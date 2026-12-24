package com.example.agentic_ai_platform.marketing.service;

import com.example.agentic_ai_platform.marketing.entity.MarketingBlogPost;
import com.example.agentic_ai_platform.marketing.serviceimpl.GroqContentGenerator;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Generates topic-matched editorial cover images for generated blogs using:
 * 1. Gemini Image generation (if configured with image quota)
 * 2. Free Pollinations AI Flux image generation ($0, zero API key required)
 * 3. Guaranteed built-in 1200x630 domain-aware vector SVG editorial cover fallback
 */
@Service
public class BlogImageService {

    private static final Logger log = LoggerFactory.getLogger(BlogImageService.class);
    private static final String GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models/";

    private final TenantMailService tenantMailService;
    private final GroqContentGenerator groq;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final String publicBaseUrl;

    public BlogImageService(
            TenantMailService tenantMailService,
            ObjectMapper objectMapper,
            @Value("${app.marketing.tracking.base-url:http://localhost:9095}") String publicBaseUrl) {
        this(tenantMailService, null, objectMapper, publicBaseUrl);
    }

    @Autowired
    public BlogImageService(
            TenantMailService tenantMailService,
            GroqContentGenerator groq,
            ObjectMapper objectMapper,
            @Value("${app.marketing.tracking.base-url:http://localhost:9095}") String publicBaseUrl) {
        this.tenantMailService = tenantMailService;
        this.groq = groq;
        this.objectMapper = objectMapper;
        this.publicBaseUrl = publicBaseUrl != null ? publicBaseUrl.replaceAll("/+$", "") : "http://localhost:9095";
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(12))
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();
    }

    private record GeneratedImage(byte[] bytes, String mime, String provider) {}

    public String buildCoverUrl(String slug) {
        return publicBaseUrl + "/api/public/blogs/" + slug + "/cover";
    }

    public String buildVersionedCoverUrl(String slug, long version) {
        return buildCoverUrl(slug) + "?v=" + version;
    }

    /**
     * Generates a cover image strictly grounded in what is written inside the blog post,
     * stores binary/mime in the entity, sets a cache-busted coverImageUrl, and embeds it in htmlContent.
     */
    public void generateAndAttachCover(MarketingBlogPost post, UUID tenantId, String requestedPrompt) {
        if (post == null) return;

        String visualPrompt = deriveVisualPromptFromBlog(post, requestedPrompt);
        post.setCoverImagePrompt(visualPrompt);

        int seed = ThreadLocalRandom.current().nextInt(100_000, 9_999_999);
        GeneratedImage img = tryGeminiImage(tenantId, visualPrompt);
        if (img == null) {
            img = tryPollinationsImage(visualPrompt, seed);
        }
        if (img == null) {
            img = renderEditorialSvgCover(post.getTitle(), post.getTags(), visualPrompt, seed);
        }

        attachImageBytes(post, img.bytes(), img.mime());
        log.info("Attached {} cover image ({}, {} bytes, seed={}) for blog slug '{}'",
                img.provider(), img.mime(), img.bytes().length, seed, post.getSlug());
    }

    /**
     * Saves a user-uploaded custom cover image directly into the blog post and updates its embedded hero figure.
     */
    public void attachCustomCover(MarketingBlogPost post, byte[] imageBytes, String mimeType, String labelPrompt) {
        if (post == null || imageBytes == null || imageBytes.length == 0) {
            throw new IllegalArgumentException("Uploaded cover image cannot be empty");
        }
        String safeMime = (mimeType != null && mimeType.toLowerCase(Locale.ROOT).startsWith("image/"))
                ? mimeType.toLowerCase(Locale.ROOT)
                : "image/png";
        if (labelPrompt != null && !labelPrompt.isBlank()) {
            post.setCoverImagePrompt(labelPrompt.trim());
        } else {
            post.setCoverImagePrompt("Custom uploaded cover image");
        }
        attachImageBytes(post, imageBytes, safeMime);
    }

    private void attachImageBytes(MarketingBlogPost post, byte[] bytes, String mime) {
        post.setCoverImageData(bytes);
        post.setCoverImageMime(mime);
        long version = System.currentTimeMillis();
        String versionedUrl = buildVersionedCoverUrl(post.getSlug(), version);
        post.setCoverImageUrl(versionedUrl);
        post.setHtmlContent(embedCoverInHtml(post.getHtmlContent(), versionedUrl, post.getTitle()));
    }

    public String embedCoverInHtml(String htmlContent, String coverUrl, String title) {
        String existing = htmlContent != null ? htmlContent.trim() : "";
        String cleaned = existing.replaceFirst("(?is)^\\s*<figure\\s+class=[\"']o2i-blog-cover[\"'][^>]*>.*?</figure>\\s*", "");
        String figure = "<figure class=\"o2i-blog-cover\" style=\"margin:0 0 26px;\">"
                + "<img src=\"" + escAttr(coverUrl) + "\" alt=\"" + escAttr(title != null ? title : "Blog Cover")
                + "\" style=\"width:100%;max-height:440px;object-fit:cover;border-radius:14px;display:block;border:1px solid rgba(148,163,184,0.22);\" />"
                + "</figure>\n";
        return figure + cleaned;
    }

    private GeneratedImage tryGeminiImage(UUID tenantId, String prompt) {
        String apiKey = tenantMailService.resolveGeminiApiKey(tenantId);
        if (apiKey == null || apiKey.isBlank()) return null;

        for (String model : List.of("gemini-2.5-flash-image", "gemini-2.0-flash-exp-image-generation")) {
            try {
                Map<String, Object> body = Map.of(
                        "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt)))),
                        "generationConfig", Map.of("responseModalities", List.of("IMAGE", "TEXT"))
                );
                String url = GEMINI_BASE + model + ":generateContent?key=" + URLEncoder.encode(apiKey.trim(), StandardCharsets.UTF_8);
                HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                        .timeout(Duration.ofSeconds(18))
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                        .build();
                HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() < 200 || resp.statusCode() >= 300) continue;

                JsonNode parts = objectMapper.readTree(resp.body())
                        .path("candidates").path(0).path("content").path("parts");
                if (parts.isArray()) {
                    for (JsonNode part : parts) {
                        JsonNode inline = part.path("inlineData");
                        String b64 = inline.path("data").asText("");
                        String mime = inline.path("mimeType").asText("image/png");
                        if (!b64.isBlank()) {
                            byte[] decoded = Base64.getDecoder().decode(b64);
                            if (decoded.length > 1024) {
                                return new GeneratedImage(decoded, mime, "Gemini:" + model);
                            }
                        }
                    }
                }
            } catch (Exception e) {
                log.debug("Gemini blog image ({}) skipped: {}", model, e.getMessage());
            }
        }
        return null;
    }

    private GeneratedImage tryPollinationsImage(String prompt, int seed) {
        try {
            String url = "https://image.pollinations.ai/prompt/"
                    + URLEncoder.encode(prompt, StandardCharsets.UTF_8).replace("+", "%20")
                    + "?width=1200&height=630&nologo=true&enhance=true&model=flux&seed=" + seed;

            HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(25))
                    .header("Accept", "image/jpeg,image/png,image/webp,*/*")
                    .header("User-Agent", "O2iBlogPublisher/1.0")
                    .GET()
                    .build();

            HttpResponse<byte[]> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofByteArray());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                String ct = resp.headers().firstValue("content-type").orElse("image/jpeg").toLowerCase(Locale.ROOT);
                if (ct.contains(";")) ct = ct.substring(0, ct.indexOf(";")).trim();
                byte[] bytes = resp.body();
                if (ct.startsWith("image/") && !ct.contains("svg") && bytes != null && bytes.length > 4096) {
                    return new GeneratedImage(bytes, ct, "Pollinations-Flux");
                }
            }
        } catch (Exception e) {
            log.debug("Pollinations image fallback triggered: {}", e.getMessage());
        }
        return null;
    }

    private GeneratedImage renderEditorialSvgCover(String title, String tags, String prompt, int seed) {
        String safeTitle = title != null && !title.isBlank() ? title.trim() : "Editorial Insights";
        String combined = (safeTitle + " " + (tags != null ? tags : "") + " " + (prompt != null ? prompt : "")).toLowerCase(Locale.ROOT);

        String c1 = "#1d4ed8";
        String c2 = "#7c3aed";
        String accent = "#38bdf8";
        String motif = buildTechMotifSvg();

        if (combined.contains("real estate") || combined.contains("toronto") || combined.contains("condo")
                || combined.contains("remax") || combined.contains("home") || combined.contains("property") || combined.contains("house")) {
            c1 = "#0f172a";
            c2 = "#1d4ed8";
            accent = "#f59e0b";
            motif = buildRealEstateMotifSvg();
        } else if (combined.contains("gold") || combined.contains("jewel") || combined.contains("luxury") || combined.contains("diamond")) {
            c1 = "#271b0d";
            c2 = "#78350f";
            accent = "#fbbf24";
            motif = buildLuxuryMotifSvg();
        } else if (combined.contains("health") || combined.contains("smile") || combined.contains("dental") || combined.contains("medical")) {
            c1 = "#064e3b";
            c2 = "#0f766e";
            accent = "#34d399";
            motif = buildHealthMotifSvg();
        } else if (combined.contains("k12") || combined.contains("vr") || combined.contains("ar") || combined.contains("education") || combined.contains("learning") || combined.contains("school")) {
            c1 = "#312e81";
            c2 = "#6d28d9";
            accent = "#22d3ee";
        } else if (Math.abs(seed) % 3 == 1) {
            c1 = "#0f172a";
            c2 = "#0369a1";
            accent = "#38bdf8";
        } else if (Math.abs(seed) % 3 == 2) {
            c1 = "#1e1b4b";
            c2 = "#be185d";
            accent = "#f472b6";
        }

        List<String> lines = wrapLines(safeTitle, 32, 3);
        StringBuilder titleSvg = new StringBuilder();
        int startY = 235;
        for (int i = 0; i < lines.size(); i++) {
            titleSvg.append("<text x=\"78\" y=\"").append(startY + i * 58)
                    .append("\" fill=\"#ffffff\" font-family=\"'Segoe UI', Inter, Arial, sans-serif\" font-size=\"44\" font-weight=\"800\" letter-spacing=\"-0.8\">")
                    .append(escXml(lines.get(i))).append("</text>");
        }

        StringBuilder tagsSvg = new StringBuilder();
        String[] tagArr = (tags != null && !tags.isBlank() ? tags : "Insights,Guide,Featured").split(",");
        int tagX = 78;
        int tagY = startY + lines.size() * 58 + 34;
        for (int i = 0; i < Math.min(3, tagArr.length); i++) {
            String t = "#" + tagArr[i].trim();
            if (t.length() <= 1) continue;
            int w = Math.max(84, t.length() * 11 + 26);
            tagsSvg.append("<rect x=\"").append(tagX).append("\" y=\"").append(tagY - 24)
                    .append("\" width=\"").append(w).append("\" height=\"34\" rx=\"17\" fill=\"rgba(255,255,255,0.13)\" stroke=\"rgba(255,255,255,0.28)\"/>")
                    .append("<text x=\"").append(tagX + 14).append("\" y=\"").append(tagY - 2)
                    .append("\" fill=\"#e2e8f0\" font-family=\"'Segoe UI', Arial, sans-serif\" font-size=\"16\" font-weight=\"600\">")
                    .append(escXml(t)).append("</text>");
            tagX += w + 12;
        }

        String svg = """
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
                  <defs>
                    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%%" stop-color="%s"/>
                      <stop offset="100%%" stop-color="%s"/>
                    </linearGradient>
                    <radialGradient id="glow" cx="0.8" cy="0.3" r="0.6">
                      <stop offset="0%%" stop-color="%s" stop-opacity="0.38"/>
                      <stop offset="100%%" stop-color="%s" stop-opacity="0"/>
                    </radialGradient>
                  </defs>
                  <rect width="1200" height="630" fill="url(#bg)"/>
                  <rect width="1200" height="630" fill="url(#glow)"/>
                  <g opacity="0.14" stroke="#ffffff" stroke-width="1">
                    <line x1="0" y1="120" x2="1200" y2="120"/>
                    <line x1="0" y1="510" x2="1200" y2="510"/>
                    <line x1="78" y1="0" x2="78" y2="630"/>
                  </g>
                  %s
                  <rect x="78" y="96" width="176" height="34" rx="17" fill="%s" fill-opacity="0.24" stroke="%s" stroke-opacity="0.6"/>
                  <text x="98" y="119" fill="#ffffff" font-family="'Segoe UI', Arial, sans-serif" font-size="14" font-weight="700" letter-spacing="1.4">EDITORIAL ARTICLE</text>
                  %s
                  %s
                </svg>
                """.formatted(c1, c2, accent, c2, motif, accent, accent, titleSvg.toString(), tagsSvg.toString());

        return new GeneratedImage(svg.getBytes(StandardCharsets.UTF_8), "image/svg+xml", "Editorial-SVG");
    }

    private static String buildRealEstateMotifSvg() {
        return """
                <g transform="translate(810,120)" opacity="0.32" fill="#ffffff">
                  <rect x="20" y="160" width="72" height="240" rx="6"/>
                  <rect x="110" y="70" width="92" height="330" rx="8"/>
                  <rect x="220" y="130" width="84" height="270" rx="6"/>
                  <rect x="148" y="20" width="16" height="55" rx="4"/>
                  <path d="M0 400 L330 400" stroke="#ffffff" stroke-width="4"/>
                </g>
                """;
    }

    private static String buildLuxuryMotifSvg() {
        return """
                <g transform="translate(840,145)" opacity="0.28" stroke="#fbbf24" stroke-width="3" fill="none">
                  <polygon points="150,20 280,120 150,320 20,120"/>
                  <line x1="20" y1="120" x2="280" y2="120"/>
                  <line x1="150" y1="20" x2="100" y2="120"/>
                  <line x1="150" y1="20" x2="200" y2="120"/>
                  <line x1="100" y1="120" x2="150" y2="320"/>
                  <line x1="200" y1="120" x2="150" y2="320"/>
                </g>
                """;
    }

    private static String buildHealthMotifSvg() {
        return """
                <g transform="translate(845,155)" opacity="0.28" fill="#ffffff">
                  <rect x="110" y="40" width="60" height="220" rx="14"/>
                  <rect x="30" y="120" width="220" height="60" rx="14"/>
                  <circle cx="140" cy="150" r="145" fill="none" stroke="#ffffff" stroke-width="3"/>
                </g>
                """;
    }

    private static String buildTechMotifSvg() {
        return """
                <g transform="translate(820,125)" opacity="0.28" stroke="#ffffff" stroke-width="2.5" fill="none">
                  <circle cx="160" cy="180" r="130"/>
                  <circle cx="160" cy="180" r="82" stroke-dasharray="10 8"/>
                  <circle cx="160" cy="180" r="24" fill="#ffffff"/>
                  <circle cx="65" cy="95" r="12" fill="#ffffff"/>
                  <circle cx="265" cy="110" r="12" fill="#ffffff"/>
                  <circle cx="250" cy="275" r="12" fill="#ffffff"/>
                  <line x1="65" y1="95" x2="160" y2="180"/>
                  <line x1="265" y1="110" x2="160" y2="180"/>
                  <line x1="250" y1="275" x2="160" y2="180"/>
                </g>
                """;
    }

    private String deriveVisualPromptFromBlog(MarketingBlogPost post, String requestedPrompt) {
        if (requestedPrompt != null && !requestedPrompt.isBlank()) {
            String clean = requestedPrompt.replaceAll("\\s+", " ").trim();
            return clean.toLowerCase(Locale.ROOT).contains("no text") ? clean : (clean + ", modern editorial photography, clean composition, no text overlay");
        }

        String title = post.getTitle() != null ? post.getTitle().trim() : "Editorial Article";
        String meta = post.getMetaDescription() != null ? post.getMetaDescription().trim() : "";
        String tags = post.getTags() != null ? post.getTags().trim() : "";
        String writtenBody = stripHtmlForPrompt(post.getHtmlContent());
        String bodyExcerpt = writtenBody.length() > 900 ? writtenBody.substring(0, 900) : writtenBody;

        if (groq != null && !bodyExcerpt.isBlank()) {
            try {
                String sys = "You are an editorial art director. Read the written blog title, summary, and article text below, "
                        + "then describe ONE specific, photorealistic or sleek 3D widescreen hero cover scene (18-28 words) that visually represents "
                        + "what the article is actually about. Avoid generic abstract blobs; show real subjects/environments mentioned in the blog. "
                        + "Strictly zero text, letters, logos, or watermarks in the image. "
                        + "Return ONLY JSON: {\"prompt\": \"...\"}.";
                String usr = "Title: " + title + "\nSummary: " + meta + "\nTags: " + tags + "\nWritten Article:\n" + bodyExcerpt;
                JsonNode res = groq.generateStructuredJson(sys, usr);
                String aiScene = res.path("prompt").asText("").replaceAll("\\s+", " ").trim();
                if (aiScene.length() >= 20) {
                    return aiScene.toLowerCase(Locale.ROOT).contains("no text") ? aiScene : (aiScene + ", cinematic editorial photography, zero text");
                }
            } catch (Exception e) {
                log.debug("Groq visual prompt derivation fallback: {}", e.getMessage());
            }
        }

        return buildVisualPrompt(title, tags + (meta.isBlank() ? "" : (", " + meta)), null);
    }

    private static String stripHtmlForPrompt(String html) {
        if (html == null || html.isBlank()) return "";
        return html
                .replaceFirst("(?is)^\\s*<figure\\s+class=[\"']o2i-blog-cover[\"'][^>]*>.*?</figure>\\s*", "")
                .replaceAll("<[^>]+>", " ")
                .replace("&amp;", "&")
                .replace("&lt;", "<")
                .replace("&gt;", ">")
                .replace("&quot;", "\"")
                .replace("&#39;", "'")
                .replace("&nbsp;", " ")
                .replaceAll("\\s+", " ")
                .trim();
    }

    private static String buildVisualPrompt(String title, String tags, String requestedPrompt) {
        if (requestedPrompt != null && !requestedPrompt.isBlank()) {
            String clean = requestedPrompt.replaceAll("\\s+", " ").trim();
            return clean.contains("no text") ? clean : (clean + ", modern editorial photography, clean composition, no text overlay");
        }
        String topic = (title != null ? title : "Modern Business Strategy") + (tags != null && !tags.isBlank() ? (" (" + tags + ")") : "");
        return "Clean modern editorial wide cover photograph representing " + topic
                + ", natural cinematic lighting, high detail, minimalist composition, zero text or words";
    }

    private static List<String> wrapLines(String text, int maxChars, int maxLines) {
        List<String> out = new ArrayList<>();
        String[] words = text.split("\\s+");
        StringBuilder cur = new StringBuilder();
        for (String w : words) {
            if (cur.length() + w.length() + 1 > maxChars && cur.length() > 0) {
                out.add(cur.toString());
                cur.setLength(0);
                if (out.size() >= maxLines) break;
            }
            if (cur.length() > 0) cur.append(' ');
            cur.append(w);
        }
        if (out.size() < maxLines && cur.length() > 0) {
            out.add(cur.toString());
        }
        if (out.size() == maxLines && words.length > 0) {
            String last = out.get(maxLines - 1);
            if (!text.endsWith(last) && last.length() > 3) {
                out.set(maxLines - 1, last.substring(0, Math.min(last.length(), maxChars - 3)) + "...");
            }
        }
        return out;
    }

    private static String escAttr(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;").replace("\"", "&quot;").replace("<", "&lt;").replace(">", "&gt;");
    }

    private static String escXml(String s) {
        return escAttr(s).replace("'", "&apos;");
    }
}
