package com.example.agentic_ai_platform.marketing.service;

import com.example.agentic_ai_platform.marketing.entity.MarketingBlogPost;
import com.example.agentic_ai_platform.marketing.entity.MarketingBlogSettings;
import com.example.agentic_ai_platform.marketing.repository.MarketingBlogPostRepository;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Publishes generated blogs across free channels:
 * - Website (Built-in Public SEO page/RSS, WordPress REST API, or Custom Webhook)
 * - LinkedIn Pages (Official LinkedIn Posts REST API via free Developer App OAuth)
 * - Reddit (Official free Reddit OAuth2 Script API)
 * - WhatsApp (Free Webhook/WAHA/Evolution API, Meta Cloud API Free Tier, or 1-click wa.me fallback)
 */
@Service
public class BlogPublishingService {

    private static final Logger log = LoggerFactory.getLogger(BlogPublishingService.class);

    private final ObjectMapper objectMapper;
    private final MarketingBlogPostRepository postRepository;
    private final HttpClient httpClient;
    private final String publicBaseUrl;

    public BlogPublishingService(
            ObjectMapper objectMapper,
            MarketingBlogPostRepository postRepository,
            @Value("${app.marketing.tracking.base-url:http://localhost:9095}") String publicBaseUrl) {
        this.objectMapper = objectMapper;
        this.postRepository = postRepository;
        this.publicBaseUrl = publicBaseUrl != null ? publicBaseUrl.replaceAll("/+$", "") : "http://localhost:9095";
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(12))
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();
    }

    public String buildBuiltinPublicUrl(String slug) {
        return publicBaseUrl + "/api/public/blogs/" + slug + "/view";
    }

    public MarketingBlogPost publishPost(
            MarketingBlogPost post,
            MarketingBlogSettings settings,
            List<String> requestedChannels) {

        List<String> channels = (requestedChannels != null && !requestedChannels.isEmpty())
                ? requestedChannels.stream().map(c -> c.trim().toUpperCase(Locale.ROOT)).filter(c -> !c.isBlank()).toList()
                : parseChannelList(post.getTargetChannels());

        if (post.getPublicUrl() == null || post.getPublicUrl().isBlank()) {
            post.setPublicUrl(buildBuiltinPublicUrl(post.getSlug()));
        }

        Map<String, Map<String, Object>> results = new LinkedHashMap<>(parseResultsMap(post.getPublishResultsJson()));
        int autoSucceeded = 0;
        int hardFailed = 0;

        for (String ch : channels) {
            Map<String, Object> existing = results.get(ch);
            if (existing != null && Boolean.TRUE.equals(existing.get("ok")) && ("LINKEDIN".equals(ch) || "REDDIT".equals(ch))) {
                autoSucceeded++;
                continue;
            }
            Map<String, Object> r = switch (ch) {
                case "WEBSITE" -> publishToWebsite(post, settings);
                case "LINKEDIN" -> publishToLinkedIn(post, settings);
                case "REDDIT" -> publishToReddit(post, settings);
                case "WHATSAPP" -> publishToWhatsApp(post, settings);
                default -> resultEntry(false, true, "Unknown channel: " + ch, null);
            };
            results.put(ch, r);
            if (Boolean.TRUE.equals(r.get("ok"))) {
                autoSucceeded++;
            } else if (!Boolean.TRUE.equals(r.get("manualReady"))) {
                hardFailed++;
            }
        }

        if (autoSucceeded > 0 && hardFailed == 0) {
            post.setStatus("PUBLISHED");
        } else if (autoSucceeded > 0) {
            post.setStatus("PARTIAL");
        } else if (hardFailed > 0) {
            post.setStatus("FAILED");
        } else {
            post.setStatus("PUBLISHED");
        }

        post.setPublishedAt(Instant.now());
        post.setUpdatedAt(Instant.now());
        try {
            post.setPublishResultsJson(objectMapper.writeValueAsString(results));
        } catch (Exception e) {
            log.warn("Failed serializing publish results for post {}: {}", post.getId(), e.getMessage());
        }
        return postRepository.save(post);
    }

    private Map<String, Object> publishToWebsite(MarketingBlogPost post, MarketingBlogSettings settings) {
        String mode = (settings != null && settings.getWebsiteMode() != null)
                ? settings.getWebsiteMode().trim().toUpperCase(Locale.ROOT)
                : "BUILTIN_PUBLIC";

        String builtinUrl = buildBuiltinPublicUrl(post.getSlug());
        if ("BUILTIN_PUBLIC".equals(mode) || settings == null || isBlank(settings.getWebsiteApiUrl())) {
            post.setPublicUrl(builtinUrl);
            return resultEntry(true, false, "Published live on built-in SEO public blog & RSS feed.", builtinUrl);
        }

        try {
            if ("WORDPRESS".equals(mode)) {
                String base = settings.getWebsiteApiUrl().trim().replaceAll("/+$", "");
                String endpoint = base.contains("/wp-json/") ? base : (base + "/wp-json/wp/v2/posts");
                Map<String, Object> payload = new LinkedHashMap<>();
                payload.put("title", post.getTitle());
                payload.put("slug", post.getSlug());
                payload.put("content", post.getHtmlContent());
                payload.put("excerpt", post.getMetaDescription() != null ? post.getMetaDescription() : "");
                payload.put("status", "publish");

                String user = settings.getWebsiteUsername() != null ? settings.getWebsiteUsername().trim() : "";
                String secret = settings.getWebsiteSecret() != null ? settings.getWebsiteSecret().trim() : "";
                String basic = Base64.getEncoder().encodeToString((user + ":" + secret).getBytes(StandardCharsets.UTF_8));

                HttpRequest req = HttpRequest.newBuilder(URI.create(endpoint))
                        .timeout(Duration.ofSeconds(20))
                        .header("Authorization", "Basic " + basic)
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                        .build();
                HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                    String link = objectMapper.readTree(resp.body()).path("link").asText(builtinUrl);
                    post.setPublicUrl(link);
                    return resultEntry(true, false, "Published to WordPress (" + resp.statusCode() + ").", link);
                }
                return resultEntry(false, false, "WordPress error (" + resp.statusCode() + "): " + snippet(resp.body()), builtinUrl);
            }

            // CUSTOM_WEBHOOK
            String webhookUrl = settings.getWebsiteApiUrl().trim();
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("title", post.getTitle());
            payload.put("slug", post.getSlug());
            payload.put("metaDescription", post.getMetaDescription());
            payload.put("tags", post.getTags());
            payload.put("htmlContent", post.getHtmlContent());
            payload.put("markdownContent", post.getMarkdownContent());
            payload.put("coverImageUrl", post.getCoverImageUrl());
            payload.put("builtinUrl", builtinUrl);
            payload.put("publishedAt", Instant.now().toString());

            HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create(webhookUrl))
                    .timeout(Duration.ofSeconds(20))
                    .header("Content-Type", "application/json");
            if (!isBlank(settings.getWebsiteSecret())) {
                builder.header("Authorization", "Bearer " + settings.getWebsiteSecret().trim());
            }
            HttpResponse<String> resp = httpClient.send(
                    builder.POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload))).build(),
                    HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                String remoteUrl = builtinUrl;
                try {
                    String u = objectMapper.readTree(resp.body()).path("url").asText("");
                    if (!u.isBlank()) remoteUrl = u;
                } catch (Exception ignored) {}
                post.setPublicUrl(remoteUrl);
                return resultEntry(true, false, "Published via website webhook (" + resp.statusCode() + ").", remoteUrl);
            }
            return resultEntry(false, false, "Website webhook failed (" + resp.statusCode() + "): " + snippet(resp.body()), builtinUrl);
        } catch (Exception e) {
            return resultEntry(false, false, "Website publish error: " + e.getMessage(), builtinUrl);
        }
    }

    private Map<String, Object> publishToLinkedIn(MarketingBlogPost post, MarketingBlogSettings settings) {
        if (settings == null || isBlank(settings.getLinkedinAccessToken()) || isBlank(settings.getLinkedinAuthorUrn())) {
            return resultEntry(false, true, true, "Queued for Chrome Extension auto-post on LinkedIn.", null);
        }
        try {
            String commentary = !isBlank(post.getLinkedinCopy()) ? post.getLinkedinCopy().trim() : post.getTitle();
            if (!isBlank(post.getPublicUrl()) && !commentary.contains(post.getPublicUrl())) {
                commentary = commentary + "\n\nRead full article: " + post.getPublicUrl();
            }

            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("author", settings.getLinkedinAuthorUrn().trim());
            payload.put("commentary", commentary);
            payload.put("visibility", "PUBLIC");
            payload.put("lifecycleState", "PUBLISHED");
            payload.put("isReshareDisabledByAuthor", false);
            payload.put("distribution", Map.of(
                    "feedDistribution", "MAIN_FEED",
                    "targetEntities", List.of(),
                    "thirdPartyDistributionChannels", List.of()
            ));
            if (!isBlank(post.getPublicUrl())) {
                payload.put("content", Map.of(
                        "article", Map.of(
                                "source", post.getPublicUrl(),
                                "title", post.getTitle(),
                                "description", post.getMetaDescription() != null ? post.getMetaDescription() : ""
                        )
                ));
            }

            HttpRequest req = HttpRequest.newBuilder(URI.create("https://api.linkedin.com/rest/posts"))
                    .timeout(Duration.ofSeconds(20))
                    .header("Authorization", "Bearer " + settings.getLinkedinAccessToken().trim())
                    .header("LinkedIn-Version", "202401")
                    .header("X-Restli-Protocol-Version", "2.0.0")
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                    .build();

            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                String postUrn = resp.headers().firstValue("x-restli-id").orElse("");
                String url = !postUrn.isBlank() ? ("https://www.linkedin.com/feed/update/" + postUrn) : null;
                return resultEntry(true, false, "Published to LinkedIn Page (" + resp.statusCode() + ").", url);
            }
            return resultEntry(false, false, "LinkedIn API error (" + resp.statusCode() + "): " + snippet(resp.body()), null);
        } catch (Exception e) {
            return resultEntry(false, false, "LinkedIn publish error: " + e.getMessage(), null);
        }
    }

    private Map<String, Object> publishToReddit(MarketingBlogPost post, MarketingBlogSettings settings) {
        if (settings == null
                || isBlank(settings.getRedditClientId())
                || isBlank(settings.getRedditClientSecret())
                || isBlank(settings.getRedditUsername())
                || isBlank(settings.getRedditPassword())
                || isBlank(settings.getRedditSubreddit())) {
            return resultEntry(false, true, true, "Queued for Chrome Extension auto-post on Reddit.", null);
        }

        try {
            String userAgent = "O2iBlogStudio/1.0 by u/" + settings.getRedditUsername().trim();
            String basic = Base64.getEncoder().encodeToString(
                    (settings.getRedditClientId().trim() + ":" + settings.getRedditClientSecret().trim()).getBytes(StandardCharsets.UTF_8));
            String tokenForm = "grant_type=password&username=" + enc(settings.getRedditUsername().trim())
                    + "&password=" + enc(settings.getRedditPassword());

            HttpRequest tokenReq = HttpRequest.newBuilder(URI.create("https://www.reddit.com/api/v1/access_token"))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", "Basic " + basic)
                    .header("User-Agent", userAgent)
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString(tokenForm))
                    .build();

            HttpResponse<String> tokenResp = httpClient.send(tokenReq, HttpResponse.BodyHandlers.ofString());
            if (tokenResp.statusCode() < 200 || tokenResp.statusCode() >= 300) {
                return resultEntry(false, false, "Reddit OAuth failed (" + tokenResp.statusCode() + "): " + snippet(tokenResp.body()), null);
            }
            String accessToken = objectMapper.readTree(tokenResp.body()).path("access_token").asText("");
            if (accessToken.isBlank()) {
                return resultEntry(false, false, "Reddit OAuth returned no token: " + snippet(tokenResp.body()), null);
            }

            String sub = settings.getRedditSubreddit().trim().replaceFirst("^r/", "");
            String rTitle = !isBlank(post.getRedditTitle()) ? post.getRedditTitle().trim() : post.getTitle();
            String rText = !isBlank(post.getRedditCopy()) ? post.getRedditCopy().trim() : post.getMarkdownContent();
            if (!isBlank(post.getPublicUrl()) && (rText == null || !rText.contains(post.getPublicUrl()))) {
                rText = (rText != null ? rText : "") + "\n\nFull article: " + post.getPublicUrl();
            }

            String submitForm = "api_type=json&kind=self&sr=" + enc(sub)
                    + "&title=" + enc(rTitle)
                    + "&text=" + enc(rText != null ? rText : "");

            HttpRequest submitReq = HttpRequest.newBuilder(URI.create("https://oauth.reddit.com/api/submit"))
                    .timeout(Duration.ofSeconds(20))
                    .header("Authorization", "Bearer " + accessToken)
                    .header("User-Agent", userAgent)
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString(submitForm))
                    .build();

            HttpResponse<String> submitResp = httpClient.send(submitReq, HttpResponse.BodyHandlers.ofString());
            if (submitResp.statusCode() >= 200 && submitResp.statusCode() < 300) {
                JsonNode json = objectMapper.readTree(submitResp.body()).path("json");
                JsonNode errs = json.path("errors");
                if (errs.isArray() && !errs.isEmpty()) {
                    return resultEntry(false, false, "Reddit rejected post: " + errs.toString(), null);
                }
                String postUrl = json.path("data").path("url").asText("");
                return resultEntry(true, false, "Posted to r/" + sub + ".", postUrl.isBlank() ? null : postUrl);
            }
            return resultEntry(false, false, "Reddit submit error (" + submitResp.statusCode() + "): " + snippet(submitResp.body()), null);
        } catch (Exception e) {
            return resultEntry(false, false, "Reddit publish error: " + e.getMessage(), null);
        }
    }

    private Map<String, Object> publishToWhatsApp(MarketingBlogPost post, MarketingBlogSettings settings) {
        if (settings == null || "SHARE_LINK".equalsIgnoreCase(settings.getWhatsappMode()) || isBlank(settings.getWhatsappApiUrl())) {
            return resultEntry(false, true, "Ready for 1-click free WhatsApp Share (or set free WAHA/Meta webhook in Settings).", null);
        }

        String text = !isBlank(post.getWhatsappCopy()) ? post.getWhatsappCopy().trim() : post.getTitle();
        if (!isBlank(post.getPublicUrl()) && !text.contains(post.getPublicUrl())) {
            text = text + "\n\nRead more: " + post.getPublicUrl();
        }
        List<String> recipients = parseCommaList(settings.getWhatsappRecipients());
        if (recipients.isEmpty()) {
            return resultEntry(false, true, "No WhatsApp recipients configured — ready for 1-click Share.", null);
        }

        try {
            if ("CLOUD_API".equalsIgnoreCase(settings.getWhatsappMode())) {
                String phoneId = settings.getWhatsappApiUrl().trim().replaceAll("^/+|/+$", "");
                String endpoint = phoneId.startsWith("http")
                        ? phoneId
                        : ("https://graph.facebook.com/v20.0/" + phoneId + "/messages");
                int sent = 0;
                String lastErr = "";
                for (String to : recipients) {
                    Map<String, Object> body = Map.of(
                            "messaging_product", "whatsapp",
                            "to", to,
                            "type", "text",
                            "text", Map.of("preview_url", true, "body", text)
                    );
                    HttpRequest req = HttpRequest.newBuilder(URI.create(endpoint))
                            .timeout(Duration.ofSeconds(15))
                            .header("Authorization", "Bearer " + (settings.getWhatsappToken() != null ? settings.getWhatsappToken().trim() : ""))
                            .header("Content-Type", "application/json")
                            .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                            .build();
                    HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
                    if (resp.statusCode() >= 200 && resp.statusCode() < 300) sent++;
                    else lastErr = "(" + resp.statusCode() + ") " + snippet(resp.body());
                }
                if (sent > 0) {
                    return resultEntry(true, false, "Sent via WhatsApp Cloud API to " + sent + "/" + recipients.size() + " recipients.", null);
                }
                return resultEntry(false, false, "WhatsApp Cloud API error: " + lastErr, null);
            }

            // Free self-hosted webhook (e.g. WAHA / Evolution API / custom gateway)
            Map<String, Object> payload = Map.of(
                    "title", post.getTitle(),
                    "message", text,
                    "url", post.getPublicUrl() != null ? post.getPublicUrl() : "",
                    "recipients", recipients
            );
            HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create(settings.getWhatsappApiUrl().trim()))
                    .timeout(Duration.ofSeconds(15))
                    .header("Content-Type", "application/json");
            if (!isBlank(settings.getWhatsappToken())) {
                builder.header("Authorization", "Bearer " + settings.getWhatsappToken().trim());
            }
            HttpResponse<String> resp = httpClient.send(
                    builder.POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload))).build(),
                    HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                return resultEntry(true, false, "Broadcast via WhatsApp webhook (" + resp.statusCode() + ").", null);
            }
            return resultEntry(false, false, "WhatsApp webhook failed (" + resp.statusCode() + "): " + snippet(resp.body()), null);
        } catch (Exception e) {
            return resultEntry(false, false, "WhatsApp publish error: " + e.getMessage(), null);
        }
    }

    public MarketingBlogPost queueExtensionChannels(
            MarketingBlogPost post,
            List<String> requestedChannels,
            String redditSubredditOverride,
            MarketingBlogSettings settings) {
        if (post.getPublicUrl() == null || post.getPublicUrl().isBlank()) {
            post.setPublicUrl(buildBuiltinPublicUrl(post.getSlug()));
        }
        Map<String, Map<String, Object>> results = new LinkedHashMap<>(parseResultsMap(post.getPublishResultsJson()));
        if (!results.containsKey("WEBSITE") || !Boolean.TRUE.equals(results.get("WEBSITE").get("ok"))) {
            results.put("WEBSITE", publishToWebsite(post, settings));
        }

        List<String> socialChannels = (requestedChannels == null || requestedChannels.isEmpty())
                ? List.of("LINKEDIN", "REDDIT")
                : requestedChannels.stream()
                        .map(c -> c.trim().toUpperCase(Locale.ROOT))
                        .filter(c -> "LINKEDIN".equals(c) || "REDDIT".equals(c))
                        .distinct()
                        .toList();

        String cleanSub = !isBlank(redditSubredditOverride)
                ? redditSubredditOverride.trim().replaceFirst("^/?r/", "")
                : (!isBlank(settings != null ? settings.getRedditSubreddit() : null)
                        ? settings.getRedditSubreddit().trim().replaceFirst("^/?r/", "")
                        : "");

        for (String ch : socialChannels) {
            Map<String, Object> entry = resultEntry(false, true, true,
                    "Queued for Chrome Extension auto-post on " + ("LINKEDIN".equals(ch) ? "LinkedIn" : "Reddit") + ".",
                    null);
            if ("REDDIT".equals(ch) && !cleanSub.isBlank()) {
                entry.put("subreddit", cleanSub);
            }
            results.put(ch, entry);
        }

        java.util.LinkedHashSet<String> mergedTarget = new java.util.LinkedHashSet<>(parseChannelList(post.getTargetChannels()));
        mergedTarget.add("WEBSITE");
        mergedTarget.addAll(socialChannels);
        post.setTargetChannels(String.join(",", mergedTarget));

        if ("DRAFT".equals(post.getStatus()) || "FAILED".equals(post.getStatus())) {
            post.setStatus("PUBLISHED");
            if (post.getPublishedAt() == null) post.setPublishedAt(Instant.now());
        }
        post.setUpdatedAt(Instant.now());
        try {
            post.setPublishResultsJson(objectMapper.writeValueAsString(results));
        } catch (Exception e) {
            log.warn("Failed serializing queued extension channels for {}: {}", post.getId(), e.getMessage());
        }
        return postRepository.save(post);
    }

    public Map<String, Object> findNextExtensionJob(java.util.UUID tenantId, MarketingBlogSettings settings) {
        List<MarketingBlogPost> posts = new java.util.ArrayList<>(postRepository.findAllByTenantIdOrderByCreatedAtDesc(tenantId));
        java.util.Collections.reverse(posts); // Oldest queued blog first

        for (MarketingBlogPost post : posts) {
            if ("DRAFT".equals(post.getStatus()) || "SCHEDULED".equals(post.getStatus())) {
                continue;
            }
            Map<String, Map<String, Object>> results = parseResultsMap(post.getPublishResultsJson());
            String publicUrl = !isBlank(post.getPublicUrl()) ? post.getPublicUrl() : buildBuiltinPublicUrl(post.getSlug());

            for (String ch : List.of("LINKEDIN", "REDDIT")) {
                Map<String, Object> entry = results.get(ch);
                if (entry == null) continue;
                boolean alreadyOk = Boolean.TRUE.equals(entry.get("ok"));
                boolean queuedExt = Boolean.TRUE.equals(entry.get("queuedExt"));
                if (alreadyOk || !queuedExt) continue;

                Map<String, Object> job = new LinkedHashMap<>();
                job.put("hasJob", true);
                job.put("postId", post.getId().toString());
                job.put("channel", ch);
                job.put("title", post.getTitle());
                job.put("publicUrl", publicUrl);

                if ("LINKEDIN".equals(ch)) {
                    String copy = !isBlank(post.getLinkedinCopy()) ? post.getLinkedinCopy().trim() : post.getTitle();
                    if (!copy.contains(publicUrl)) {
                        copy = copy + "\n\nRead full article: " + publicUrl;
                    }
                    job.put("text", copy);
                } else {
                    String rTitle = !isBlank(post.getRedditTitle()) ? post.getRedditTitle().trim() : post.getTitle();
                    if (rTitle.length() > 290) rTitle = rTitle.substring(0, 290);
                    String rText = !isBlank(post.getRedditCopy()) ? post.getRedditCopy().trim() : post.getMarkdownContent();
                    if (rText == null) rText = "";
                    if (!rText.contains(publicUrl)) {
                        rText = (rText.isBlank() ? "" : rText + "\n\n") + "Full article: " + publicUrl;
                    }
                    Object entrySub = entry.get("subreddit");
                    String sub = entrySub != null && !entrySub.toString().isBlank()
                            ? entrySub.toString().trim()
                            : (settings != null && !isBlank(settings.getRedditSubreddit())
                                    ? settings.getRedditSubreddit().trim().replaceFirst("^/?r/", "")
                                    : "");
                    job.put("redditTitle", rTitle);
                    job.put("text", rText);
                    job.put("subreddit", sub);
                }
                return job;
            }
        }
        return Map.of("hasJob", false);
    }

    public MarketingBlogPost recordExtensionResult(
            MarketingBlogPost post,
            String channel,
            boolean success,
            String postUrl,
            String errorMessage) {
        String ch = channel != null ? channel.trim().toUpperCase(Locale.ROOT) : "LINKEDIN";
        Map<String, Map<String, Object>> results = new LinkedHashMap<>(parseResultsMap(post.getPublishResultsJson()));
        Map<String, Object> prev = results.get(ch);
        String msg = success
                ? ("Posted automatically via Chrome Extension to " + ("REDDIT".equals(ch) ? "Reddit" : "LinkedIn") + ".")
                : (!isBlank(errorMessage) ? errorMessage.trim() : "Chrome Extension could not complete post.");

        Map<String, Object> entry = resultEntry(success, !success, false, msg, !isBlank(postUrl) ? postUrl.trim() : null);
        if (prev != null && prev.get("subreddit") != null) {
            entry.put("subreddit", prev.get("subreddit"));
        }
        results.put(ch, entry);

        if ("DRAFT".equals(post.getStatus()) || "FAILED".equals(post.getStatus())) {
            post.setStatus("PUBLISHED");
        }
        post.setUpdatedAt(Instant.now());
        try {
            post.setPublishResultsJson(objectMapper.writeValueAsString(results));
        } catch (Exception e) {
            log.warn("Failed serializing extension result for {}: {}", post.getId(), e.getMessage());
        }
        return postRepository.save(post);
    }

    @SuppressWarnings("unchecked")
    private Map<String, Map<String, Object>> parseResultsMap(String raw) {
        if (raw == null || raw.isBlank()) return Map.of();
        try {
            return objectMapper.readValue(raw, Map.class);
        } catch (Exception e) {
            return Map.of();
        }
    }

    private static Map<String, Object> resultEntry(boolean ok, boolean manualReady, String message, String url) {
        return resultEntry(ok, manualReady, false, message, url);
    }

    private static Map<String, Object> resultEntry(boolean ok, boolean manualReady, boolean queuedExt, String message, String url) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("ok", ok);
        m.put("manualReady", manualReady);
        m.put("queuedExt", queuedExt);
        m.put("message", message);
        m.put("url", url);
        m.put("at", Instant.now().toString());
        return m;
    }

    public static List<String> parseChannelList(String raw) {
        if (raw == null || raw.isBlank()) return List.of("WEBSITE", "LINKEDIN", "REDDIT", "WHATSAPP");
        return Arrays.stream(raw.split(","))
                .map(s -> s.trim().toUpperCase(Locale.ROOT))
                .filter(s -> !s.isBlank())
                .distinct()
                .toList();
    }

    private static List<String> parseCommaList(String raw) {
        if (raw == null || raw.isBlank()) return List.of();
        return Arrays.stream(raw.split("[,\\r\\n]+"))
                .map(String::trim)
                .filter(s -> !s.isBlank())
                .toList();
    }

    private static String enc(String val) {
        return URLEncoder.encode(val != null ? val : "", StandardCharsets.UTF_8);
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    private static String snippet(String s) {
        if (s == null) return "";
        String cleaned = s.replaceAll("\\s+", " ").trim();
        return cleaned.length() <= 180 ? cleaned : cleaned.substring(0, 180);
    }
}
