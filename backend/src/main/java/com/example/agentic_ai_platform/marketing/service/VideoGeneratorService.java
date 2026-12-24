package com.example.agentic_ai_platform.marketing.service;

import com.example.agentic_ai_platform.documents.entity.Document;
import com.example.agentic_ai_platform.documents.entity.DocumentContent;
import com.example.agentic_ai_platform.documents.repository.DocumentContentRepository;
import com.example.agentic_ai_platform.documents.repository.DocumentRepository;
import com.example.agentic_ai_platform.marketing.serviceimpl.GroqContentGenerator;
import java.math.BigDecimal;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;

/**
 * Generates and stores cinematic MP4 marketing videos using Google Gemini (Omni / Veo).
 */
@Service
public class VideoGeneratorService {

    private static final Logger log = LoggerFactory.getLogger(VideoGeneratorService.class);

    private final GroqContentGenerator groq;
    private final DocumentRepository documents;
    private final DocumentContentRepository contents;
    private final GeminiVideoService geminiVideoService;
    private final TenantMailService tenantMailService;

    public VideoGeneratorService(
            GroqContentGenerator groq,
            DocumentRepository documents,
            DocumentContentRepository contents,
            GeminiVideoService geminiVideoService,
            TenantMailService tenantMailService) {
        this.groq = groq;
        this.documents = documents;
        this.contents = contents;
        this.geminiVideoService = geminiVideoService;
        this.tenantMailService = tenantMailService;
    }

    public boolean isGeminiVideoConfigured() {
        return geminiVideoService != null && geminiVideoService.isConfigured();
    }

    public record VideoResult(UUID assetId, String filename, String title, int sizeBytes, boolean hasVoiceover) {}

    public VideoResult generateAndSave(
            UUID tenantId,
            String uploadedBy,
            AutoContextAggregatorService.AggregatedContext ctx,
            String folder,
            String tone,
            String brandColorHex,
            String aspectRatio) throws Exception {
        return generateAndSave(tenantId, uploadedBy, ctx, folder, tone, brandColorHex, aspectRatio, null, null, null, null);
    }

    public VideoResult generateAndSave(
            UUID tenantId,
            String uploadedBy,
            AutoContextAggregatorService.AggregatedContext ctx,
            String folder,
            String tone,
            String brandColorHex,
            String aspectRatio,
            byte[] characterPhotoBytes,
            String characterName,
            String characterVoice,
            byte[] screenPhotoBytes) throws Exception {

        String geminiPrompt = buildGeminiVideoPrompt(
                ctx, tone, aspectRatio, characterName, characterVoice,
                characterPhotoBytes != null && characterPhotoBytes.length > 0,
                screenPhotoBytes != null && screenPhotoBytes.length > 0);

        String tenantGeminiKey = tenantMailService != null ? tenantMailService.resolveGeminiApiKey(tenantId) : null;
        GeminiVideoService.GeneratedVideo generated = geminiVideoService.generateCinematicVideo(
                geminiPrompt, aspectRatio, characterPhotoBytes, screenPhotoBytes, tenantGeminiKey, null);

        String title = sanitize(ctx.suggestedTitle());
        if (title.isBlank()) title = "AI Cinematic Video";

        return persistVideoAsset(
                tenantId, uploadedBy, ctx, folder, title, aspectRatio,
                generated.mp4Bytes(), generated.modelUsed());
    }

    private VideoResult persistVideoAsset(
            UUID tenantId,
            String uploadedBy,
            AutoContextAggregatorService.AggregatedContext ctx,
            String folder,
            String title,
            String aspectRatio,
            byte[] videoBytes,
            String modelUsed) throws Exception {

        boolean vertical = "9:16".equals(aspectRatio);
        String safeSlug = title.replaceAll("[^a-zA-Z0-9\\-_ ]", "").trim().replaceAll("\\s+", "_");
        if (safeSlug.isBlank()) safeSlug = "Auto_Video";
        if (safeSlug.length() > 55) safeSlug = safeSlug.substring(0, 55);
        String filename = safeSlug + "_" + (vertical ? "9x16" : "16x9") + ".mp4";
        String safeFolder = (folder != null && !folder.isBlank()) ? folder.trim().replaceAll("[\\\\/]", "_") : "AI Generated";

        String hash = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(videoBytes));
        Document doc = documents.save(new Document(
                UUID.randomUUID(),
                tenantId,
                filename,
                "video/mp4",
                videoBytes.length,
                "MARKETING_ASSET",
                safeFolder + "/VIDEO",
                uploadedBy != null && !uploadedBy.isBlank() ? uploadedBy : "auto-studio",
                hash,
                ctx.contextText(),
                Map.of(
                        "title", title,
                        "aspectRatio", aspectRatio != null ? aspectRatio : "16:9",
                        "sources", ctx.sourcesSummary(),
                        "engine", modelUsed != null ? modelUsed : "gemini"
                ),
                Map.of(),
                BigDecimal.valueOf(98),
                "STORED",
                null
        ));
        contents.save(new DocumentContent(doc.getId(), videoBytes));
        return new VideoResult(doc.getId(), filename, title, videoBytes.length, true);
    }

    private String buildGeminiVideoPrompt(
            AutoContextAggregatorService.AggregatedContext ctx,
            String tone,
            String aspectRatio,
            String characterName,
            String characterVoice,
            boolean hasCharacterRef,
            boolean hasScreenRef) {
        String raw = ctx.contextText() != null ? ctx.contextText() : "";
        String cleanedPrompt = raw
                .replace("=== USER VIDEO SCRIPT & CREATIVE DIRECTION (FOLLOW STRICTLY) ===", "")
                .replace("=== PRIMARY USER BRIEF & DIALOGUE SCRIPT (HIGHEST PRIORITY) ===", "")
                .trim();

        if (cleanedPrompt.length() < 120 || cleanedPrompt.contains("=== PLATFORM DOCUMENTS")) {
            try {
                String sys = "You are an AI video director writing a single vivid, realistic cinematic prompt for Google Gemini video generation. "
                        + "Return ONLY JSON {\"videoPrompt\": \"...\"} max 180 words. "
                        + "Describe a realistic human presenter in a modern corporate office with spoken dialogue grounded strictly in the provided context — NO slide decks or bullet lists.";
                String usr = "Title: " + ctx.suggestedTitle() + "\nAudience: " + ctx.targetAudience() + "\nTone: " + tone
                        + "\nFormat: " + ("9:16".equals(aspectRatio) ? "9:16 vertical" : "16:9 widescreen")
                        + "\nContext:\n" + (cleanedPrompt.length() > 3500 ? cleanedPrompt.substring(0, 3500) : cleanedPrompt);
                JsonNode node = groq.generateStructuredJson(sys, usr);
                String distilled = node.path("videoPrompt").asText("").trim();
                if (!distilled.isBlank()) {
                    cleanedPrompt = distilled;
                }
            } catch (Exception e) {
                log.debug("Falling back to raw context for Gemini video prompt: {}", e.getMessage());
            }
        }

        StringBuilder finalPrompt = new StringBuilder();
        finalPrompt.append(cleanedPrompt.length() > 3800 ? cleanedPrompt.substring(0, 3800) : cleanedPrompt);
        if (hasCharacterRef) {
            String nameHint = (characterName != null && !characterName.isBlank()) ? " (" + sanitize(characterName) + ")" : "";
            finalPrompt.append("\n\nPresenter Reference").append(nameHint)
                    .append(": Match the uploaded presenter photo's exact facial features, skin tone, hair, and outfit consistently while speaking naturally with accurate lip-sync.");
        }
        if (hasScreenRef) {
            finalPrompt.append("\nMonitor Display Reference: Display the uploaded website UI screenshot clearly and legibly on the ultra-wide 4K computer monitor beside the presenter without inventing a fake UI.");
        }
        String voiceLabel = resolveVoiceLabel(characterVoice, raw);
        if (!voiceLabel.isBlank()) {
            finalPrompt.append("\nVoice Style Preference: ").append(voiceLabel).append(".");
        }
        return finalPrompt.toString();
    }

    private static String resolveVoiceLabel(String requestedVoice, String rawText) {
        String v = requestedVoice != null ? requestedVoice.trim().toUpperCase(Locale.ROOT) : "";
        return switch (v) {
            case "IN_MALE" -> "Confident Indian English male voice";
            case "IN_FEMALE" -> "Professional Indian English female voice";
            case "MALE", "US_MALE" -> "Professional American English male voice";
            case "FEMALE", "US_FEMALE" -> "Professional American English female voice";
            default -> {
                String lower = rawText != null ? rawText.toLowerCase(Locale.ROOT) : "";
                if (lower.contains("indian")) {
                    yield (lower.contains("female") || lower.contains("woman"))
                            ? "Professional Indian English female voice"
                            : "Confident Indian English male voice";
                }
                yield "";
            }
        };
    }

    private static String sanitize(String s) {
        if (s == null) return "";
        return s.replaceAll("[\\r\\n\\t]+", " ").replaceAll("\\s+", " ").trim();
    }
}
