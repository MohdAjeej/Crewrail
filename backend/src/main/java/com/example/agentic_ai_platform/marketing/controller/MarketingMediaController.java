package com.example.agentic_ai_platform.marketing.controller;

import com.example.agentic_ai_platform.marketing.entity.MarketingMediaJob;
import com.example.agentic_ai_platform.marketing.repository.MarketingMediaJobRepository;
import com.example.agentic_ai_platform.marketing.service.AutoContextAggregatorService;
import com.example.agentic_ai_platform.marketing.service.BrochureGeneratorService;
import com.example.agentic_ai_platform.marketing.service.VideoGeneratorService;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/marketing/media")
public class MarketingMediaController {

    private static final Logger log = LoggerFactory.getLogger(MarketingMediaController.class);

    private final AutoContextAggregatorService contextAggregator;
    private final BrochureGeneratorService brochureGenerator;
    private final VideoGeneratorService videoGenerator;
    private final MarketingMediaJobRepository jobRepository;
    private final ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor();

    public record GenerateMediaRequest(
            Boolean createBrochure,
            Boolean createVideo,
            String sourceMode,
            String sourceId,
            String sourceUrl,
            String folder,
            String tone,
            String brandColor,
            String aspectRatio,
            String customNotes,
            String characterImageBase64,
            String characterName,
            String characterVoice,
            String screenImageBase64
    ) {}

    public MarketingMediaController(
            AutoContextAggregatorService contextAggregator,
            BrochureGeneratorService brochureGenerator,
            VideoGeneratorService videoGenerator,
            MarketingMediaJobRepository jobRepository) {
        this.contextAggregator = contextAggregator;
        this.brochureGenerator = brochureGenerator;
        this.videoGenerator = videoGenerator;
        this.jobRepository = jobRepository;
    }

    @GetMapping("/auto-sources")
    public Map<String, Object> getAutoSources(JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        Map<String, Object> info = new LinkedHashMap<>(contextAggregator.inspectAvailableSources(tenant));
        info.put("geminiVideoConfigured", videoGenerator.isGeminiVideoConfigured());
        return info;
    }

    @GetMapping("/jobs")
    public List<Map<String, Object>> listJobs(JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        return jobRepository.findAllByTenantIdOrderByCreatedAtDesc(tenant).stream()
                .limit(30)
                .map(this::toDto)
                .toList();
    }

    @GetMapping("/jobs/{jobId}")
    public Map<String, Object> getJob(@PathVariable UUID jobId, JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        MarketingMediaJob job = jobRepository.findByJobIdAndTenantId(jobId, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Media job not found"));
        return toDto(job);
    }

    @DeleteMapping("/jobs/{jobId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteJob(@PathVariable UUID jobId, JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        jobRepository.findByJobIdAndTenantId(jobId, tenant).ifPresent(jobRepository::delete);
    }

    @PostMapping("/generate")
    public ResponseEntity<Map<String, Object>> generate(
            @RequestBody(required = false) GenerateMediaRequest req,
            JwtAuthenticationToken auth) {

        UUID tenant = tenantId(auth);
        String actor = auth.getToken().getClaimAsString("email");
        boolean wantBrochure = req == null || req.createBrochure() == null || req.createBrochure();
        boolean wantVideo = req == null || req.createVideo() == null || req.createVideo();
        if (!wantBrochure && !wantVideo) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select Brochure, Video, or both.");
        }

        String sourceMode = (req != null && req.sourceMode() != null && !req.sourceMode().isBlank())
                ? req.sourceMode().trim().toUpperCase()
                : "AUTO_ALL";
        UUID sourceUuid = null;
        if (req != null && req.sourceId() != null && !req.sourceId().isBlank()) {
            try {
                sourceUuid = UUID.fromString(req.sourceId().trim());
            } catch (IllegalArgumentException e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid sourceId");
            }
        }
        String sourceUrl = req != null ? req.sourceUrl() : null;
        String folder = (req != null && req.folder() != null && !req.folder().isBlank()) ? req.folder().trim() : "AI Generated";
        String tone = (req != null && req.tone() != null && !req.tone().isBlank()) ? req.tone().trim() : "EXECUTIVE";
        String brandColor = (req != null && req.brandColor() != null && !req.brandColor().isBlank()) ? req.brandColor().trim() : "#2563EB";
        String aspectRatio = (req != null && req.aspectRatio() != null && !req.aspectRatio().isBlank()) ? req.aspectRatio().trim() : "16:9";
        String customNotes = req != null ? req.customNotes() : null;
        byte[] characterPhotoBytes = decodeOptionalImageBase64(req != null ? req.characterImageBase64() : null, "Character photo");
        String characterName = (req != null && req.characterName() != null) ? req.characterName().trim() : "";
        String characterVoice = (req != null && req.characterVoice() != null) ? req.characterVoice().trim() : "";
        byte[] screenPhotoBytes = decodeOptionalImageBase64(req != null ? req.screenImageBase64() : null, "Website/screen screenshot");

        String jobType = (wantBrochure && wantVideo) ? "BOTH" : (wantBrochure ? "BROCHURE" : "VIDEO");
        UUID jobId = UUID.randomUUID();
        String initialMsg = "PROMPT_ONLY".equals(sourceMode)
                ? "Preparing your script & uploaded visual assets..."
                : "Gathering platform context automatically...";
        MarketingMediaJob initial = jobRepository.save(new MarketingMediaJob(
                jobId,
                tenant,
                jobType,
                sourceMode,
                "Auto Marketing Kit",
                "QUEUED",
                initialMsg
        ));

        final UUID finalSourceUuid = sourceUuid;
        executor.submit(() -> runGenerationPipeline(
                jobId, tenant, actor, wantBrochure, wantVideo,
                sourceMode, finalSourceUuid, sourceUrl, folder, tone, brandColor, aspectRatio, customNotes,
                characterPhotoBytes, characterName, characterVoice, screenPhotoBytes
        ));

        return ResponseEntity.status(HttpStatus.ACCEPTED).body(toDto(initial));
    }

    private byte[] decodeOptionalImageBase64(String rawBase64, String label) {
        if (rawBase64 == null || rawBase64.isBlank()) return null;
        try {
            String cleaned = rawBase64.trim();
            int commaIdx = cleaned.indexOf(',');
            if (cleaned.startsWith("data:") && commaIdx > 0) {
                cleaned = cleaned.substring(commaIdx + 1);
            }
            byte[] decoded = java.util.Base64.getDecoder().decode(cleaned);
            if (decoded.length == 0 || decoded.length > 6 * 1024 * 1024) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + " must be under 6 MB.");
            }
            return decoded;
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid " + label.toLowerCase() + " encoding.");
        }
    }

    private void runGenerationPipeline(
            UUID jobId,
            UUID tenantId,
            String actor,
            boolean wantBrochure,
            boolean wantVideo,
            String sourceMode,
            UUID sourceId,
            String sourceUrl,
            String folder,
            String tone,
            String brandColor,
            String aspectRatio,
            String customNotes,
            byte[] characterPhotoBytes,
            String characterName,
            String characterVoice,
            byte[] screenPhotoBytes) {

        MarketingMediaJob job = jobRepository.findById(jobId).orElse(null);
        if (job == null) return;

        try {
            job.updateProgress("GATHERING_DATA", "Reading catalogs, proposals, audience lists, SEO & chatbot insights...");
            jobRepository.save(job);

            AutoContextAggregatorService.AggregatedContext ctx = contextAggregator.gatherContext(
                    tenantId, sourceMode, sourceId, sourceUrl, customNotes
            );
            job.setTitle(ctx.suggestedTitle());
            job.setSourcesSummary(ctx.sourcesSummary());
            jobRepository.save(job);

            UUID brochureAssetId = null;
            UUID videoAssetId = null;

            if (wantBrochure) {
                job.updateProgress("RENDERING_BROCHURE", "Drafting copy & rendering PDF brochure...");
                jobRepository.save(job);
                BrochureGeneratorService.BrochureResult bRes = brochureGenerator.generateAndSave(
                        tenantId, actor, ctx, folder, tone, brandColor
                );
                brochureAssetId = bRes.assetId();
                job.setTitle(bRes.title());
                jobRepository.save(job);
            }

            if (wantVideo) {
                job.updateProgress("RENDERING_VIDEO", "Generating cinematic AI video via Google Gemini — this can take 1-3 minutes...");
                jobRepository.save(job);
                VideoGeneratorService.VideoResult vRes = videoGenerator.generateAndSave(
                        tenantId, actor, ctx, folder, tone, brandColor, aspectRatio,
                        characterPhotoBytes, characterName, characterVoice, screenPhotoBytes
                );
                videoAssetId = vRes.assetId();
                if (!wantBrochure) {
                    job.setTitle(vRes.title());
                }
            }

            String doneMsg = (wantBrochure && wantVideo)
                    ? "Brochure PDF and Promo Video MP4 generated and saved!"
                    : (wantBrochure ? "Brochure PDF generated and saved!" : "Promo Video MP4 generated and saved!");
            job.markCompleted(brochureAssetId, videoAssetId, doneMsg);
            jobRepository.save(job);
            log.info("Media generation job {} completed (brochure={}, video={})", jobId, brochureAssetId, videoAssetId);
        } catch (Exception e) {
            log.error("Media generation job {} failed: {}", jobId, e.getMessage(), e);
            job.markFailed(e.getMessage());
            jobRepository.save(job);
        }
    }

    private Map<String, Object> toDto(MarketingMediaJob j) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("jobId", j.getJobId().toString());
        m.put("jobType", j.getJobType());
        m.put("sourceMode", j.getSourceMode());
        m.put("title", j.getTitle());
        m.put("status", j.getStatus());
        m.put("progressMessage", j.getProgressMessage() != null ? j.getProgressMessage() : "");
        m.put("brochureAssetId", j.getBrochureAssetId() != null ? j.getBrochureAssetId().toString() : null);
        m.put("videoAssetId", j.getVideoAssetId() != null ? j.getVideoAssetId().toString() : null);
        m.put("sourcesSummary", j.getSourcesSummary() != null ? j.getSourcesSummary() : "");
        m.put("errorMessage", j.getErrorMessage() != null ? j.getErrorMessage() : "");
        m.put("createdAt", j.getCreatedAt() != null ? j.getCreatedAt().toString() : "");
        m.put("completedAt", j.getCompletedAt() != null ? j.getCompletedAt().toString() : "");
        return m;
    }

    private UUID tenantId(JwtAuthenticationToken auth) {
        try {
            return UUID.fromString(auth.getToken().getClaimAsString("tenant_id"));
        } catch (RuntimeException e) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Token has no valid tenant_id claim");
        }
    }
}
