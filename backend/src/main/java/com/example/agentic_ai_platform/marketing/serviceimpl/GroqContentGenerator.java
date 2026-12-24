package com.example.agentic_ai_platform.marketing.serviceimpl;

import com.example.agentic_ai_platform.marketing.service.TenantMailService;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
public class GroqContentGenerator {
    private static final Logger log = LoggerFactory.getLogger(GroqContentGenerator.class);

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final String apiKey;
    private final String model;
    private final String baseUrl;

    @Autowired(required = false)
    private TenantMailService tenantMailService;

    private TenantMailService.ResolvedGroqContext resolveActiveGroq() {
        if (tenantMailService != null) {
            try {
                Authentication auth = SecurityContextHolder.getContext().getAuthentication();
                if (auth instanceof JwtAuthenticationToken jwt) {
                    String tid = jwt.getToken().getClaimAsString("tenant_id");
                    if (tid != null && !tid.isBlank()) {
                        return tenantMailService.resolveGroqContext(UUID.fromString(tid));
                    }
                }
            } catch (Exception ignored) {}
        }
        return new TenantMailService.ResolvedGroqContext(
                apiKey != null && !apiKey.isBlank(), false,
                apiKey != null ? apiKey : "",
                model != null && !model.isBlank() ? model : "openai/gpt-oss-120b",
                baseUrl);
    }

    public record GeneratedContent(String subject, String contentHtml, String contentText) {}

    /** Generate arbitrary JSON content without failing on strict provider json_object quirks or reasoning wrapping. */
    public JsonNode generateStructuredJson(String systemPrompt, String userPrompt) {
        TenantMailService.ResolvedGroqContext groqCtx = resolveActiveGroq();
        if (!groqCtx.configured()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Groq provider is not configured. Set GROQ_API_KEY in Workspace Env.");
        }
        try {
            // Attempt 1: strict json_object mode
            HttpResponse<String> response = callChatCompletions(systemPrompt, userPrompt, true);
            JsonNode parsed = tryParseResponse(response);
            if (parsed != null) {
                return parsed;
            }

            // Attempt 2: plain mode with explicit raw-JSON suffix (handles 400 json_validate_failed & truncated/prose responses)
            log.warn("Groq strict json_object attempt failed (status={}); retrying in plain JSON extraction mode", response.statusCode());
            String retrySystem = systemPrompt + "\nIMPORTANT: Output ONLY one valid raw JSON object starting with '{' and ending with '}'. No markdown fences, no commentary.";
            HttpResponse<String> retryResponse = callChatCompletions(retrySystem, userPrompt, false);
            if (retryResponse.statusCode() < 200 || retryResponse.statusCode() >= 300) {
                String detail = retryResponse.body();
                try { detail = objectMapper.readTree(detail).path("error").path("message").asText(detail); } catch (Exception ignored) {}
                log.error("Groq structured generation failed ({}): {}", retryResponse.statusCode(), detail);
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "AI structured generation failed (" + retryResponse.statusCode() + "): " + detail);
            }

            JsonNode retryParsed = tryParseResponse(retryResponse);
            if (retryParsed != null) {
                return retryParsed;
            }

            log.error("Groq returned unparseable JSON on both attempts. Last body snippet: {}",
                    retryResponse.body() != null && retryResponse.body().length() > 600
                            ? retryResponse.body().substring(0, 600)
                            : retryResponse.body());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "AI returned invalid JSON. Please retry.");
        } catch (ResponseStatusException e) {
            throw e;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "AI generation was interrupted");
        } catch (Exception e) {
            log.error("Groq structured generation failed", e);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "AI returned invalid JSON. Please retry.");
        }
    }

    private JsonNode tryParseResponse(HttpResponse<String> response) {
        if (response == null || response.statusCode() < 200 || response.statusCode() >= 300) {
            return null;
        }
        try {
            JsonNode root = objectMapper.readTree(response.body());
            JsonNode choice = root.path("choices").path(0);
            String content = choice.path("message").path("content").asText("").trim();
            if (content.isBlank()) {
                log.warn("Groq returned blank structured content; finish_reason={}", choice.path("finish_reason").asText("unknown"));
                return null;
            }
            JsonNode extracted = extractValidJsonObject(content);
            if (extracted == null) {
                log.warn("Could not extract JSON object (finish_reason={}): {}",
                        choice.path("finish_reason").asText("unknown"),
                        content.length() > 350 ? content.substring(0, 350) : content);
            }
            return extracted;
        } catch (Exception e) {
            log.warn("JSON response parse error: {}", e.getMessage());
            return null;
        }
    }

    private JsonNode extractValidJsonObject(String raw) {
        String cleaned = raw.replaceAll("(?s)<think>.*?</think>", "").trim();

        // 1. Try direct parse
        JsonNode direct = tryReadObject(cleaned);
        if (direct != null) return direct;

        // 2. Try fenced code blocks anywhere in text
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("(?s)```(?:json)?\\s*(\\{.*?\\})\\s*```").matcher(cleaned);
        while (m.find()) {
            JsonNode fenced = tryReadObject(m.group(1));
            if (fenced != null) return fenced;
        }

        // 3. Scan balanced { ... } objects and pick the largest valid non-empty JSON object
        JsonNode best = null;
        int bestLen = -1;
        for (int i = 0; i < cleaned.length(); i++) {
            if (cleaned.charAt(i) != '{') continue;
            int depth = 0;
            boolean inStr = false;
            boolean escaped = false;
            for (int j = i; j < cleaned.length(); j++) {
                char c = cleaned.charAt(j);
                if (escaped) {
                    escaped = false;
                    continue;
                }
                if (c == '\\' && inStr) {
                    escaped = true;
                    continue;
                }
                if (c == '"') {
                    inStr = !inStr;
                    continue;
                }
                if (!inStr) {
                    if (c == '{') depth++;
                    else if (c == '}') {
                        depth--;
                        if (depth == 0) {
                            String candidate = cleaned.substring(i, j + 1);
                            JsonNode parsed = tryReadObject(candidate);
                            if (parsed != null && candidate.length() > bestLen) {
                                best = parsed;
                                bestLen = candidate.length();
                            }
                            break;
                        }
                    }
                }
            }
        }
        return best;
    }

    private JsonNode tryReadObject(String candidate) {
        if (candidate == null || candidate.isBlank()) return null;
        try {
            JsonNode node = objectMapper.readTree(candidate.trim());
            return (node != null && node.isObject() && !node.isEmpty()) ? node : null;
        } catch (Exception ignored) {
            return null;
        }
    }

    private HttpResponse<String> callChatCompletions(String systemPrompt, String userPrompt, boolean useJsonFormat) throws Exception {
        TenantMailService.ResolvedGroqContext groqCtx = resolveActiveGroq();
        ObjectNode body = objectMapper.createObjectNode();
        body.put("model", groqCtx.model());
        body.put("temperature", 0.15);
        body.put("max_tokens", 6144);
        if (useJsonFormat) {
            body.putObject("response_format").put("type", "json_object");
        }
        ArrayNode messages = body.putArray("messages");
        messages.addObject().put("role", "system").put("content", systemPrompt);
        messages.addObject().put("role", "user").put("content", userPrompt);
        HttpRequest request = HttpRequest.newBuilder(URI.create(groqCtx.baseUrl() + "/chat/completions"))
                .timeout(Duration.ofSeconds(60))
                .header("Authorization", "Bearer " + groqCtx.apiKey())
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body))).build();
        return httpClient.send(request, HttpResponse.BodyHandlers.ofString());
    }

    public GroqContentGenerator(ObjectMapper objectMapper,
            @Value("${app.ai.groq-api-key:}") String apiKey,
            @Value("${app.ai.groq-model:openai/gpt-oss-120b}") String model,
            @Value("${app.ai.groq-base-url:https://api.groq.com/openai/v1}") String baseUrl) {
        this.objectMapper = objectMapper;
        this.apiKey = apiKey;
        this.model = model;
        this.baseUrl = baseUrl.replaceAll("/+$", "");
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    }

    public GeneratedContent generate(String domain, String industry, String tone, String topic, String callToAction) {
        return generate(domain, industry, tone, topic, callToAction, null, null);
    }

    public GeneratedContent generate(String domain, String industry, String tone, String topic, String callToAction, String prompt) {
        return generate(domain, industry, tone, topic, callToAction, prompt, null);
    }

    public GeneratedContent generate(String domain, String industry, String tone, String topic, String callToAction, String prompt, String sourceText) {
        TenantMailService.ResolvedGroqContext groqCtx = resolveActiveGroq();
        if (!groqCtx.configured()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Groq provider is not configured. Set GROQ_API_KEY in Workspace Env.");
        }

        try {
            ObjectNode requestBody = objectMapper.createObjectNode();
            requestBody.put("model", groqCtx.model());
            requestBody.put("temperature", 0.7);
            requestBody.putObject("response_format").put("type", "json_object");
            ArrayNode messages = requestBody.putArray("messages");
            messages.addObject().put("role", "system").put("content",
                    "You are an expert Fortune 500 B2B enterprise copywriter representing Oxygen to Innovation. "
                    + "Write a concise, compelling outreach email strictly grounded only in the supplied brochure/catalog source. "
                    + "Do not invent features, outcomes, prices, claims, capabilities, or offers not present in the source text. "
                    + "Use {{firstName}} (or {{firstName}} {{lastName}}) in the greeting, {{company}} only where natural, and {{senderName}} in the sign-off. "
                    + "The subject must also be engaging and personalized where natural using {{firstName}} or {{company}}. "
                    + "Return a JSON object with keys: 'subject', 'contentHtml', and 'contentText'.");

            StringBuilder userPrompt = new StringBuilder();
            userPrompt.append("Target Domain: ").append(domain != null && !domain.isBlank() ? domain : "Enterprise").append("\n");
            userPrompt.append("Industry: ").append(industry != null && !industry.isBlank() ? industry : "Technology").append("\n");
            userPrompt.append("Tone: ").append(tone != null && !tone.isBlank() ? tone : "EXECUTIVE").append("\n");
            userPrompt.append("Topic: ").append(topic != null && !topic.isBlank() ? topic : "ERP Modernisation & AI Supply Chain Integration").append("\n");
            userPrompt.append("Call to Action: ").append(callToAction != null && !callToAction.isBlank() ? callToAction : "Schedule a 15-Minute Architecture Review").append("\n");
            if (prompt != null && !prompt.isBlank()) {
                userPrompt.append("Custom Instructions / Key Angle: ").append(prompt.trim()).append("\n");
            }
            if (sourceText == null || sourceText.isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Brochure/catalog source text is required");
            }
            String boundedSource = sourceText.length() > 18000 ? sourceText.substring(0, 18000) : sourceText;
            userPrompt.append("\nBROCHURE/CATALOG SOURCE (use as the only factual source):\n<<<\n")
                    .append(boundedSource).append("\n>>>\n");

            messages.addObject().put("role", "user").put("content", userPrompt.toString());

            HttpRequest request = HttpRequest.newBuilder(URI.create(groqCtx.baseUrl() + "/chat/completions"))
                    .timeout(Duration.ofSeconds(45))
                    .header("Authorization", "Bearer " + groqCtx.apiKey())
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(requestBody)))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                JsonNode root = objectMapper.readTree(response.body());
                String contentStr = root.path("choices").path(0).path("message").path("content").asText();
                JsonNode parsed = objectMapper.readTree(contentStr);
                String subject = parsed.path("subject").asText();
                String html = parsed.path("contentHtml").asText();
                String text = parsed.path("contentText").asText();
                if (!subject.isBlank() && (!html.isBlank() || !text.isBlank())) {
                    return new GeneratedContent(
                            subject,
                            !html.isBlank() ? html : "<p>" + text.replace("\n", "<br/>") + "</p>",
                            !text.isBlank() ? text : html.replaceAll("<[^>]*>", "")
                    );
                }
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Groq provider returned an empty or invalid content schema");
            } else {
                String errorDetail = response.body();
                try {
                    JsonNode errNode = objectMapper.readTree(response.body());
                    if (errNode.has("error") && errNode.get("error").has("message")) {
                        errorDetail = errNode.get("error").get("message").asText();
                    }
                } catch (Exception ignored) {}
                log.error("Groq API email generation error (status {}): {}", response.statusCode(), response.body());
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Groq email generation failed (" + response.statusCode() + "): " + errorDetail);
            }
        } catch (ResponseStatusException exception) {
            throw exception;
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Groq provider request was interrupted");
        } catch (Exception exception) {
            log.error("Groq email draft generation failed", exception);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Groq email draft generation failed: " + exception.getMessage());
        }
    }
}
