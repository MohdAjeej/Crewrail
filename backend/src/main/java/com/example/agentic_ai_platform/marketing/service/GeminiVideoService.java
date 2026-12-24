package com.example.agentic_ai_platform.marketing.service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * Generates real cinematic AI video (moving human presenter, office environment, lip-synced audio,
 * and monitor visuals) using Google's Gemini Developer API (Gemini Omni Interactions API / Veo).
 */
@Service
public class GeminiVideoService {

    private static final Logger log = LoggerFactory.getLogger(GeminiVideoService.class);
    private static final String BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final String defaultApiKey;
    private final String defaultModel;

    public record GeneratedVideo(byte[] mp4Bytes, String modelUsed) {}

    public GeminiVideoService(
            ObjectMapper objectMapper,
            @Value("${app.ai.gemini-api-key:}") String defaultApiKey,
            @Value("${app.ai.gemini-video-model:AUTO}") String defaultModel) {
        this.objectMapper = objectMapper;
        this.defaultApiKey = defaultApiKey != null ? defaultApiKey.trim() : "";
        this.defaultModel = (defaultModel != null && !defaultModel.isBlank()) ? defaultModel.trim() : "AUTO";
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(15))
                .followRedirects(HttpClient.Redirect.ALWAYS)
                .build();
    }

    public boolean isConfigured() {
        return !defaultApiKey.isBlank();
    }

    public GeneratedVideo generateCinematicVideo(
            String promptText,
            String aspectRatio,
            byte[] characterPhotoBytes,
            byte[] screenPhotoBytes,
            String overrideApiKey,
            String overrideModel) throws Exception {

        String apiKey = (overrideApiKey != null && !overrideApiKey.isBlank()) ? overrideApiKey.trim() : defaultApiKey;
        if (apiKey.isBlank()) {
            throw new IllegalStateException(
                    "Gemini API key is not configured. Set GEMINI_API_KEY on the server or paste your Gemini API key in the Video Studio modal.");
        }

        String requestedModel = (overrideModel != null && !overrideModel.isBlank()) ? overrideModel.trim() : defaultModel;
        List<String> candidates = resolveModelCandidates(requestedModel);
        boolean vertical = "9:16".equals(aspectRatio);

        Exception lastModelUnavailable = null;
        for (String model : candidates) {
            try {
                byte[] mp4 = model.startsWith("gemini-omni")
                        ? generateWithInteractions(apiKey, model, promptText, vertical, characterPhotoBytes, screenPhotoBytes)
                        : generateWithVeo(apiKey, model, promptText, vertical, characterPhotoBytes, screenPhotoBytes);
                return new GeneratedVideo(mp4, model);
            } catch (ModelUnavailableException e) {
                log.warn("Gemini video model {} unavailable/unsupported on this key ({}); trying fallback if any", model, e.getMessage());
                lastModelUnavailable = e;
            }
        }

        throw new IllegalStateException(
                "No configured Gemini video model succeeded"
                        + (lastModelUnavailable != null ? ": " + lastModelUnavailable.getMessage() : "."));
    }

    private List<String> resolveModelCandidates(String requestedModel) {
        if (requestedModel == null || requestedModel.isBlank() || "AUTO".equalsIgnoreCase(requestedModel)) {
            return List.of(
                    "gemini-omni-1.2-flash",
                    "gemini-omni-1.1-flash",
                    "gemini-omni-flash-preview",
                    "veo-3.1-generate-001",
                    "veo-3.0-generate-001",
                    "veo-2.0-generate-001"
            );
        }
        return List.of(requestedModel.trim());
    }

    private byte[] generateWithInteractions(
            String apiKey,
            String model,
            String promptText,
            boolean vertical,
            byte[] characterPhotoBytes,
            byte[] screenPhotoBytes) throws Exception {

        ObjectNode body = objectMapper.createObjectNode();
        body.put("model", model);
        body.put("background", true);

        ArrayNode input = body.putArray("input");
        if (characterPhotoBytes != null && characterPhotoBytes.length > 0) {
            input.addObject()
                    .put("type", "image")
                    .put("data", Base64.getEncoder().encodeToString(characterPhotoBytes))
                    .put("mime_type", detectImageMime(characterPhotoBytes));
            input.addObject()
                    .put("type", "text")
                    .put("text", "Reference Image (Presenter): Preserve this presenter's exact facial likeness, natural expressions, and professional appearance.");
        }
        if (screenPhotoBytes != null && screenPhotoBytes.length > 0) {
            input.addObject()
                    .put("type", "image")
                    .put("data", Base64.getEncoder().encodeToString(screenPhotoBytes))
                    .put("mime_type", detectImageMime(screenPhotoBytes));
            input.addObject()
                    .put("type", "text")
                    .put("text", "Reference Image (Website Display): Show this exact website UI crisply and readably inside the studio computer monitor beside the presenter.");
        }
        input.addObject()
                .put("type", "text")
                .put("text", promptText);

        boolean hasRefs = (characterPhotoBytes != null && characterPhotoBytes.length > 0)
                || (screenPhotoBytes != null && screenPhotoBytes.length > 0);
        ObjectNode videoConfig = body.putObject("generation_config").putObject("video_config");
        videoConfig.put("task", hasRefs ? "reference_to_video" : "text_to_video");

        ObjectNode responseFormat = body.putObject("response_format");
        responseFormat.put("type", "video");
        responseFormat.put("delivery", "uri");
        responseFormat.put("duration", "15s");
        responseFormat.put("resolution", "720p");
        responseFormat.put("aspect_ratio", vertical ? "9:16" : "16:9");

        HttpResponse<String> startResp = sendJsonPost(BASE_URL + "/interactions", apiKey, body);
        if (startResp.statusCode() < 200 || startResp.statusCode() >= 300) {
            throw classifyHttpFailure(model, startResp.statusCode(), startResp.body());
        }

        JsonNode current = objectMapper.readTree(startResp.body());
        String interactionId = current.path("id").asText("");
        String status = current.path("status").asText("").toLowerCase(Locale.ROOT);

        long deadline = System.currentTimeMillis() + 240_000L;
        while (!"completed".equals(status)) {
            if ("failed".equals(status) || "cancelled".equals(status)) {
                String errMsg = current.path("error").path("message").asText(current.path("error").toString());
                throw new IllegalStateException("Gemini Omni video generation " + status + ": " + errMsg);
            }
            if (interactionId.isBlank()) {
                byte[] direct = extractVideoBytes(current, apiKey);
                if (direct != null) return direct;
                throw new IllegalStateException("Gemini Interactions API returned no interaction id or video output.");
            }
            if (System.currentTimeMillis() > deadline) {
                throw new IllegalStateException("Gemini video generation timed out after 4 minutes (id=" + interactionId + ").");
            }
            Thread.sleep(5000);
            HttpResponse<String> pollResp = sendGet(BASE_URL + "/interactions/" + interactionId, apiKey);
            if (pollResp.statusCode() < 200 || pollResp.statusCode() >= 300) {
                throw classifyHttpFailure(model, pollResp.statusCode(), pollResp.body());
            }
            current = objectMapper.readTree(pollResp.body());
            status = current.path("status").asText("").toLowerCase(Locale.ROOT);
        }

        byte[] mp4 = extractVideoBytes(current, apiKey);
        if (mp4 == null || mp4.length == 0) {
            throw new IllegalStateException("Gemini Omni completed but did not return an MP4 video payload.");
        }
        return mp4;
    }

    private byte[] generateWithVeo(
            String apiKey,
            String model,
            String promptText,
            boolean vertical,
            byte[] characterPhotoBytes,
            byte[] screenPhotoBytes) throws Exception {

        // Attempt 1: full multi-reference assets when images exist; Attempt 2: fallback without referenceImages if 400
        boolean hasChar = characterPhotoBytes != null && characterPhotoBytes.length > 0;
        boolean hasScreen = screenPhotoBytes != null && screenPhotoBytes.length > 0;
        boolean hasRefs = hasChar || hasScreen;

        HttpResponse<String> startResp = sendVeoPredict(apiKey, model, promptText, vertical, characterPhotoBytes, screenPhotoBytes, hasRefs);
        if (startResp.statusCode() == 400 && hasRefs) {
            log.warn("Veo model {} rejected referenceImages (400); retrying with primary image/text prompt only", model);
            byte[] primary = hasChar ? characterPhotoBytes : screenPhotoBytes;
            startResp = sendVeoPredict(apiKey, model, promptText, vertical, primary, null, false);
        }
        if (startResp.statusCode() == 400 && (hasChar || hasScreen)) {
            log.warn("Veo model {} rejected image field (400); retrying with text prompt only", model);
            startResp = sendVeoPredict(apiKey, model, promptText, vertical, null, null, false);
        }

        if (startResp.statusCode() < 200 || startResp.statusCode() >= 300) {
            throw classifyHttpFailure(model, startResp.statusCode(), startResp.body());
        }

        JsonNode opNode = objectMapper.readTree(startResp.body());
        String opName = opNode.path("name").asText("");
        if (opName.isBlank()) {
            throw new IllegalStateException("Veo predictLongRunning returned no operation name.");
        }

        long deadline = System.currentTimeMillis() + 240_000L;
        while (!opNode.path("done").asBoolean(false)) {
            if (System.currentTimeMillis() > deadline) {
                throw new IllegalStateException("Veo video generation timed out after 4 minutes (" + opName + ").");
            }
            Thread.sleep(6000);
            String pollPath = opName.startsWith("http") ? opName : (BASE_URL + "/" + opName.replaceAll("^/+", ""));
            HttpResponse<String> pollResp = sendGet(pollPath, apiKey);
            if (pollResp.statusCode() < 200 || pollResp.statusCode() >= 300) {
                throw classifyHttpFailure(model, pollResp.statusCode(), pollResp.body());
            }
            opNode = objectMapper.readTree(pollResp.body());
        }

        if (opNode.has("error") && !opNode.path("error").isNull()) {
            throw new IllegalStateException("Veo operation failed: " + opNode.path("error").path("message").asText(opNode.path("error").toString()));
        }

        byte[] mp4 = extractVideoBytes(opNode, apiKey);
        if (mp4 == null || mp4.length == 0) {
            throw new IllegalStateException("Veo operation completed but returned no video URI or bytes.");
        }
        return mp4;
    }

    private HttpResponse<String> sendVeoPredict(
            String apiKey,
            String model,
            String promptText,
            boolean vertical,
            byte[] characterPhotoBytes,
            byte[] screenPhotoBytes,
            boolean useReferenceImagesArray) throws Exception {

        ObjectNode body = objectMapper.createObjectNode();
        ArrayNode instances = body.putArray("instances");
        ObjectNode inst = instances.addObject();
        inst.put("prompt", promptText);

        boolean hasChar = characterPhotoBytes != null && characterPhotoBytes.length > 0;
        boolean hasScreen = screenPhotoBytes != null && screenPhotoBytes.length > 0;

        if (useReferenceImagesArray && (hasChar || hasScreen)) {
            ArrayNode refs = inst.putArray("referenceImages");
            if (hasChar) {
                ObjectNode ref = refs.addObject();
                ref.put("referenceType", "asset");
                ObjectNode img = ref.putObject("image");
                img.put("bytesBase64Encoded", Base64.getEncoder().encodeToString(characterPhotoBytes));
                img.put("mimeType", detectImageMime(characterPhotoBytes));
            }
            if (hasScreen) {
                ObjectNode ref = refs.addObject();
                ref.put("referenceType", "asset");
                ObjectNode img = ref.putObject("image");
                img.put("bytesBase64Encoded", Base64.getEncoder().encodeToString(screenPhotoBytes));
                img.put("mimeType", detectImageMime(screenPhotoBytes));
            }
        } else if (hasChar) {
            ObjectNode img = inst.putObject("image");
            img.put("bytesBase64Encoded", Base64.getEncoder().encodeToString(characterPhotoBytes));
            img.put("mimeType", detectImageMime(characterPhotoBytes));
        } else if (hasScreen) {
            ObjectNode img = inst.putObject("image");
            img.put("bytesBase64Encoded", Base64.getEncoder().encodeToString(screenPhotoBytes));
            img.put("mimeType", detectImageMime(screenPhotoBytes));
        }

        ObjectNode params = body.putObject("parameters");
        params.put("sampleCount", 1);
        params.put("resolution", "720p");
        // Veo referenceImages supports 16:9 widescreen
        params.put("aspectRatio", (useReferenceImagesArray && (hasChar || hasScreen)) ? "16:9" : (vertical ? "9:16" : "16:9"));
        params.put("durationSeconds", 8);
        if (!model.startsWith("veo-2")) {
            params.put("personGeneration", "allow_adult");
        }

        return sendJsonPost(BASE_URL + "/models/" + model + ":predictLongRunning", apiKey, body);
    }

    private byte[] extractVideoBytes(JsonNode root, String apiKey) throws Exception {
        List<JsonNode> nodesToScan = new ArrayList<>();
        nodesToScan.add(root);
        if (root.has("response")) nodesToScan.add(root.path("response"));

        // 1. Check Veo response.generateVideoResponse.generatedSamples[0].video
        JsonNode samples = root.path("response").path("generateVideoResponse").path("generatedSamples");
        if (samples.isArray() && !samples.isEmpty()) {
            JsonNode vid = samples.get(0).path("video");
            byte[] fromSample = resolveVideoNode(vid, apiKey);
            if (fromSample != null) return fromSample;
        }

        // 2. Check Interactions outputs array
        JsonNode outputs = root.path("outputs");
        if (outputs.isArray()) {
            for (JsonNode out : outputs) {
                String type = out.path("type").asText("").toLowerCase(Locale.ROOT);
                String mime = out.path("mime_type").asText(out.path("mimeType").asText("")).toLowerCase(Locale.ROOT);
                if ("video".equals(type) || mime.startsWith("video/")) {
                    byte[] fromOut = resolveVideoNode(out, apiKey);
                    if (fromOut != null) return fromOut;
                }
            }
        }

        // 3. Direct output_video / video wrapper
        for (JsonNode parent : nodesToScan) {
            for (String key : List.of("output_video", "video")) {
                if (parent.has(key)) {
                    byte[] found = resolveVideoNode(parent.path(key), apiKey);
                    if (found != null) return found;
                }
            }
        }
        return null;
    }

    private byte[] resolveVideoNode(JsonNode node, String apiKey) throws Exception {
        if (node == null || node.isMissingNode() || node.isNull()) return null;
        for (String b64Field : List.of("data", "bytesBase64Encoded")) {
            String b64 = node.path(b64Field).asText("");
            if (!b64.isBlank()) {
                return Base64.getDecoder().decode(b64);
            }
        }
        for (String uriField : List.of("uri", "fileUri", "downloadUri")) {
            String uri = node.path(uriField).asText("");
            if (!uri.isBlank()) {
                return downloadMediaUri(uri, apiKey);
            }
        }
        return null;
    }

    private byte[] downloadMediaUri(String uri, String apiKey) throws Exception {
        HttpRequest req = HttpRequest.newBuilder(URI.create(uri))
                .timeout(Duration.ofSeconds(120))
                .header("x-goog-api-key", apiKey)
                .GET()
                .build();
        HttpResponse<byte[]> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofByteArray());
        if (resp.statusCode() < 200 || resp.statusCode() >= 300 || resp.body() == null || resp.body().length == 0) {
            throw new IllegalStateException("Failed downloading generated video (" + resp.statusCode() + ") from " + uri);
        }
        return resp.body();
    }

    private HttpResponse<String> sendJsonPost(String url, String apiKey, ObjectNode payload) throws Exception {
        HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                .timeout(Duration.ofSeconds(90))
                .header("Content-Type", "application/json")
                .header("x-goog-api-key", apiKey)
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                .build();
        return httpClient.send(req, HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> sendGet(String url, String apiKey) throws Exception {
        HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                .timeout(Duration.ofSeconds(45))
                .header("x-goog-api-key", apiKey)
                .GET()
                .build();
        return httpClient.send(req, HttpResponse.BodyHandlers.ofString());
    }

    private RuntimeException classifyHttpFailure(String model, int status, String body) {
        String message = body != null ? body : ("HTTP " + status);
        try {
            JsonNode err = objectMapper.readTree(body).path("error");
            String msg = err.path("message").asText("");
            if (!msg.isBlank()) message = msg;
        } catch (Exception ignored) {}

        String lower = message.toLowerCase(Locale.ROOT);
        if (status == 404
                || lower.contains("is not found")
                || lower.contains("not supported for predict")
                || lower.contains("unknown model")
                || lower.contains("shut down")) {
            return new ModelUnavailableException(model + " (" + status + "): " + message);
        }
        if (status == 401 || status == 403) {
            return new IllegalStateException("Gemini API authentication/permission denied (" + status + "): " + message);
        }
        if (status == 429 || lower.contains("quota") || lower.contains("billing")) {
            return new IllegalStateException("Gemini API paid-tier quota/billing required (" + status + "): " + message);
        }
        return new IllegalStateException("Gemini API video error (" + status + "): " + message);
    }

    private static String detectImageMime(byte[] bytes) {
        if (bytes != null && bytes.length >= 12) {
            if ((bytes[0] & 0xFF) == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47) {
                return "image/png";
            }
            if (bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F'
                    && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P') {
                return "image/webp";
            }
        }
        return "image/jpeg";
    }

    private static class ModelUnavailableException extends RuntimeException {
        ModelUnavailableException(String message) {
            super(message);
        }
    }
}
