package com.example.agentic_ai_platform.marketing.controller;

import com.example.agentic_ai_platform.marketing.entity.MarketingBlogPost;
import com.example.agentic_ai_platform.marketing.entity.MarketingBlogSettings;
import com.example.agentic_ai_platform.marketing.repository.MarketingBlogPostRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingBlogSettingsRepository;
import com.example.agentic_ai_platform.marketing.service.BlogAutoPilotScheduler;
import com.example.agentic_ai_platform.marketing.service.BlogGenerationService;
import com.example.agentic_ai_platform.marketing.service.BlogImageService;
import com.example.agentic_ai_platform.marketing.service.BlogPublishingService;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

@RestController
@RequestMapping("/api/marketing/blogs")
public class MarketingBlogController {

    private final MarketingBlogPostRepository postRepository;
    private final MarketingBlogSettingsRepository settingsRepository;
    private final BlogGenerationService generationService;
    private final BlogPublishingService publishingService;
    private final BlogAutoPilotScheduler autoPilotScheduler;
    private final BlogImageService blogImageService;
    private final ObjectMapper objectMapper;

    public MarketingBlogController(
            MarketingBlogPostRepository postRepository,
            MarketingBlogSettingsRepository settingsRepository,
            BlogGenerationService generationService,
            BlogPublishingService publishingService,
            BlogAutoPilotScheduler autoPilotScheduler,
            BlogImageService blogImageService,
            ObjectMapper objectMapper) {
        this.postRepository = postRepository;
        this.settingsRepository = settingsRepository;
        this.generationService = generationService;
        this.publishingService = publishingService;
        this.autoPilotScheduler = autoPilotScheduler;
        this.blogImageService = blogImageService;
        this.objectMapper = objectMapper;
    }

    public record GenerateBlogRequest(
            String topic,
            String tone,
            List<String> targetChannels,
            Boolean publishNow,
            String scheduledAt,
            Boolean generateImage
    ) {}

    public record UpdateBlogRequest(
            String title,
            String metaDescription,
            String tags,
            String htmlContent,
            String markdownContent,
            String linkedinCopy,
            String redditTitle,
            String redditCopy,
            String whatsappCopy,
            List<String> targetChannels
    ) {}

    public record PublishBlogRequest(
            List<String> channels,
            String scheduledAt
    ) {}

    public record QueueSocialRequest(
            List<String> channels,
            String redditSubreddit
    ) {}

    public record ExtensionResultRequest(
            String channel,
            Boolean success,
            String postUrl,
            String errorMessage
    ) {}

    public record UpdateSettingsRequest(
            Boolean autoPilotEnabled,
            Integer frequencyHours,
            Boolean autoPublish,
            String defaultTone,
            List<String> targetChannels,
            String websiteMode,
            String websiteApiUrl,
            String websiteUsername,
            String websiteSecret,
            String linkedinAccessToken,
            String linkedinAuthorUrn,
            String redditClientId,
            String redditClientSecret,
            String redditUsername,
            String redditPassword,
            String redditSubreddit,
            String whatsappMode,
            String whatsappApiUrl,
            String whatsappToken,
            String whatsappRecipients
    ) {}

    @GetMapping("/overview")
    public Map<String, Object> overview(JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        List<MarketingBlogPost> posts = postRepository.findAllByTenantIdOrderByCreatedAtDesc(tenant);
        MarketingBlogSettings cfg = getOrCreateSettings(tenant);

        long published = posts.stream().filter(p -> "PUBLISHED".equals(p.getStatus()) || "PARTIAL".equals(p.getStatus())).count();
        long scheduled = posts.stream().filter(p -> "SCHEDULED".equals(p.getStatus())).count();
        long drafts = posts.stream().filter(p -> "DRAFT".equals(p.getStatus())).count();
        long extQueued = posts.stream()
                .filter(p -> p.getPublishResultsJson() != null && p.getPublishResultsJson().contains("\"queuedExt\":true"))
                .count();

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("totalPosts", posts.size());
        m.put("publishedCount", published);
        m.put("scheduledCount", scheduled);
        m.put("draftCount", drafts);
        m.put("extensionQueuedCount", extQueued);
        m.put("autoPilotEnabled", cfg.isAutoPilotEnabled());
        m.put("frequencyHours", cfg.getFrequencyHours());
        m.put("nextRunAt", cfg.getNextRunAt() != null ? cfg.getNextRunAt().toString() : null);
        m.put("lastRunAt", cfg.getLastRunAt() != null ? cfg.getLastRunAt().toString() : null);
        m.put("lastRunStatus", cfg.getLastRunStatus() != null ? cfg.getLastRunStatus() : "");
        return m;
    }

    @GetMapping("/posts")
    public List<Map<String, Object>> listPosts(JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        return postRepository.findAllByTenantIdOrderByCreatedAtDesc(tenant).stream()
                .map(this::toPostDto)
                .toList();
    }

    @GetMapping("/published")
    public List<Map<String, Object>> listTenantPublished(JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        return postRepository.findAllByTenantIdOrderByCreatedAtDesc(tenant).stream()
                .filter(p -> "PUBLISHED".equals(p.getStatus()) || "PARTIAL".equals(p.getStatus()))
                .map(this::toPostDto)
                .toList();
    }

    @PostMapping("/generate")
    public ResponseEntity<Map<String, Object>> generate(
            @RequestBody(required = false) GenerateBlogRequest req,
            JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        String topic = req != null ? req.topic() : null;
        String tone = req != null ? req.tone() : null;
        List<String> channels = req != null ? req.targetChannels() : null;
        boolean publishNow = req != null && Boolean.TRUE.equals(req.publishNow());
        boolean generateImage = req == null || req.generateImage() == null || Boolean.TRUE.equals(req.generateImage());
        Instant scheduledAt = parseInstantOrNull(req != null ? req.scheduledAt() : null);

        MarketingBlogPost created = generationService.generateAndSavePost(
                tenant, topic, tone, channels, publishNow, scheduledAt, false, generateImage);
        return ResponseEntity.status(HttpStatus.CREATED).body(toPostDto(created));
    }

    @PutMapping("/posts/{postId}")
    public Map<String, Object> updatePost(
            @PathVariable UUID postId,
            @RequestBody UpdateBlogRequest req,
            JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        MarketingBlogPost post = postRepository.findByIdAndTenantId(postId, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Blog post not found"));

        if (req.title() != null && !req.title().isBlank()) post.setTitle(req.title().trim());
        if (req.metaDescription() != null) post.setMetaDescription(req.metaDescription().trim());
        if (req.tags() != null) post.setTags(req.tags().trim());
        if (req.htmlContent() != null && !req.htmlContent().isBlank()) post.setHtmlContent(req.htmlContent());
        if (req.markdownContent() != null) post.setMarkdownContent(req.markdownContent());
        if (req.linkedinCopy() != null) post.setLinkedinCopy(req.linkedinCopy());
        if (req.redditTitle() != null) post.setRedditTitle(req.redditTitle().trim());
        if (req.redditCopy() != null) post.setRedditCopy(req.redditCopy());
        if (req.whatsappCopy() != null) post.setWhatsappCopy(req.whatsappCopy());
        if (req.targetChannels() != null && !req.targetChannels().isEmpty()) {
            post.setTargetChannels(String.join(",", req.targetChannels()));
        }
        post.setUpdatedAt(Instant.now());
        return toPostDto(postRepository.save(post));
    }

    @PostMapping("/posts/{postId}/publish")
    public Map<String, Object> publishPost(
            @PathVariable UUID postId,
            @RequestBody(required = false) PublishBlogRequest req,
            JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        MarketingBlogPost post = postRepository.findByIdAndTenantId(postId, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Blog post not found"));

        List<String> channels = (req != null && req.channels() != null && !req.channels().isEmpty())
                ? req.channels()
                : BlogPublishingService.parseChannelList(post.getTargetChannels());

        post.setTargetChannels(String.join(",", channels));

        Instant sched = parseInstantOrNull(req != null ? req.scheduledAt() : null);
        if (sched != null && sched.isAfter(Instant.now())) {
            post.setStatus("SCHEDULED");
            post.setScheduledAt(sched);
            post.setUpdatedAt(Instant.now());
            return toPostDto(postRepository.save(post));
        }

        MarketingBlogSettings cfg = getOrCreateSettings(tenant);
        MarketingBlogPost updated = publishingService.publishPost(post, cfg, channels);
        return toPostDto(updated);
    }

    @PostMapping("/posts/{postId}/regenerate-image")
    public Map<String, Object> regenerateImage(
            @PathVariable UUID postId,
            @RequestBody(required = false) Map<String, Object> body,
            JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        MarketingBlogPost post = postRepository.findByIdAndTenantId(postId, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Blog post not found"));
        if (body != null) {
            if (body.get("title") != null && !body.get("title").toString().isBlank()) {
                post.setTitle(body.get("title").toString().trim());
            }
            if (body.get("metaDescription") != null) {
                post.setMetaDescription(body.get("metaDescription").toString().trim());
            }
            if (body.get("tags") != null) {
                post.setTags(body.get("tags").toString().trim());
            }
            if (body.get("htmlContent") != null && !body.get("htmlContent").toString().isBlank()) {
                post.setHtmlContent(body.get("htmlContent").toString());
            }
        }
        String customPrompt = body != null && body.get("prompt") != null ? body.get("prompt").toString() : null;
        blogImageService.generateAndAttachCover(post, tenant, customPrompt);
        post.setUpdatedAt(Instant.now());
        return toPostDto(postRepository.save(post));
    }

    @PostMapping(value = "/posts/{postId}/upload-image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, Object> uploadCustomImage(
            @PathVariable UUID postId,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "caption", required = false) String caption,
            JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        MarketingBlogPost post = postRepository.findByIdAndTenantId(postId, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Blog post not found"));
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please select an image file to upload");
        }
        if (file.getSize() > 10 * 1024 * 1024L) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Image must be 10MB or smaller");
        }
        String ct = file.getContentType() != null ? file.getContentType().toLowerCase(java.util.Locale.ROOT) : "";
        String fname = file.getOriginalFilename() != null ? file.getOriginalFilename().toLowerCase(java.util.Locale.ROOT) : "";
        if (!ct.startsWith("image/") && !(fname.endsWith(".png") || fname.endsWith(".jpg") || fname.endsWith(".jpeg") || fname.endsWith(".webp") || fname.endsWith(".gif") || fname.endsWith(".svg"))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only PNG, JPG, WebP, GIF, or SVG images are supported");
        }
        if (ct.isBlank() || !ct.startsWith("image/")) {
            if (fname.endsWith(".jpg") || fname.endsWith(".jpeg")) ct = "image/jpeg";
            else if (fname.endsWith(".webp")) ct = "image/webp";
            else if (fname.endsWith(".gif")) ct = "image/gif";
            else if (fname.endsWith(".svg")) ct = "image/svg+xml";
            else ct = "image/png";
        }
        try {
            blogImageService.attachCustomCover(post, file.getBytes(), ct, caption);
            post.setUpdatedAt(Instant.now());
            return toPostDto(postRepository.save(post));
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed saving custom blog image: " + e.getMessage());
        }
    }

    @DeleteMapping("/posts/{postId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deletePost(@PathVariable UUID postId, JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        postRepository.findByIdAndTenantId(postId, tenant).ifPresent(postRepository::delete);
    }

    @PostMapping("/posts/{postId}/queue-social")
    public Map<String, Object> queueSocialForExtension(
            @PathVariable UUID postId,
            @RequestBody(required = false) QueueSocialRequest req,
            JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        MarketingBlogPost post = postRepository.findByIdAndTenantId(postId, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Blog post not found"));
        MarketingBlogSettings cfg = getOrCreateSettings(tenant);

        List<String> channels = (req != null && req.channels() != null && !req.channels().isEmpty())
                ? req.channels()
                : List.of("LINKEDIN", "REDDIT");
        String subreddit = req != null ? req.redditSubreddit() : null;
        if (hasText(subreddit)) {
            cfg.setRedditSubreddit(subreddit.trim().replaceFirst("^/?r/", ""));
            cfg.setUpdatedAt(Instant.now());
            settingsRepository.save(cfg);
        }

        MarketingBlogPost updated = publishingService.queueExtensionChannels(post, channels, subreddit, cfg);
        return toPostDto(updated);
    }

    @GetMapping("/extension/next-post")
    public Map<String, Object> getNextExtensionJob(JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        MarketingBlogSettings cfg = getOrCreateSettings(tenant);
        return publishingService.findNextExtensionJob(tenant, cfg);
    }

    @PostMapping("/posts/{postId}/extension-result")
    public Map<String, Object> recordExtensionResult(
            @PathVariable UUID postId,
            @RequestBody ExtensionResultRequest req,
            JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        MarketingBlogPost post = postRepository.findByIdAndTenantId(postId, tenant)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Blog post not found"));
        boolean ok = req != null && Boolean.TRUE.equals(req.success());
        String channel = req != null && hasText(req.channel()) ? req.channel() : "LINKEDIN";
        String postUrl = req != null ? req.postUrl() : null;
        String err = req != null ? req.errorMessage() : null;
        return toPostDto(publishingService.recordExtensionResult(post, channel, ok, postUrl, err));
    }

    @GetMapping("/settings")
    public Map<String, Object> getSettings(JwtAuthenticationToken auth) {
        return toSettingsDto(getOrCreateSettings(tenantId(auth)));
    }

    @PutMapping("/settings")
    public Map<String, Object> updateSettings(
            @RequestBody UpdateSettingsRequest req,
            JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        MarketingBlogSettings cfg = getOrCreateSettings(tenant);

        if (req.autoPilotEnabled() != null) {
            boolean wasEnabled = cfg.isAutoPilotEnabled();
            cfg.setAutoPilotEnabled(req.autoPilotEnabled());
            if (!wasEnabled && req.autoPilotEnabled() && cfg.getNextRunAt() == null) {
                cfg.setNextRunAt(Instant.now().plus(Math.max(1, cfg.getFrequencyHours()), ChronoUnit.HOURS));
            }
        }
        if (req.frequencyHours() != null && req.frequencyHours() >= 1) {
            cfg.setFrequencyHours(req.frequencyHours());
            if (cfg.isAutoPilotEnabled()) {
                cfg.setNextRunAt(Instant.now().plus(req.frequencyHours(), ChronoUnit.HOURS));
            }
        }
        if (req.autoPublish() != null) cfg.setAutoPublish(req.autoPublish());
        if (hasText(req.defaultTone())) cfg.setDefaultTone(req.defaultTone().trim().toUpperCase());
        if (req.targetChannels() != null && !req.targetChannels().isEmpty()) {
            cfg.setTargetChannels(String.join(",", req.targetChannels()));
        }
        if (hasText(req.websiteMode())) cfg.setWebsiteMode(req.websiteMode().trim().toUpperCase());
        if (req.websiteApiUrl() != null) cfg.setWebsiteApiUrl(req.websiteApiUrl().trim());
        if (req.websiteUsername() != null) cfg.setWebsiteUsername(req.websiteUsername().trim());
        if (hasText(req.websiteSecret())) cfg.setWebsiteSecret(req.websiteSecret().trim());
        if (hasText(req.linkedinAccessToken())) cfg.setLinkedinAccessToken(req.linkedinAccessToken().trim());
        if (req.linkedinAuthorUrn() != null) cfg.setLinkedinAuthorUrn(req.linkedinAuthorUrn().trim());
        if (req.redditClientId() != null) cfg.setRedditClientId(req.redditClientId().trim());
        if (hasText(req.redditClientSecret())) cfg.setRedditClientSecret(req.redditClientSecret().trim());
        if (req.redditUsername() != null) cfg.setRedditUsername(req.redditUsername().trim());
        if (hasText(req.redditPassword())) cfg.setRedditPassword(req.redditPassword());
        if (req.redditSubreddit() != null) cfg.setRedditSubreddit(req.redditSubreddit().trim());
        if (hasText(req.whatsappMode())) cfg.setWhatsappMode(req.whatsappMode().trim().toUpperCase());
        if (req.whatsappApiUrl() != null) cfg.setWhatsappApiUrl(req.whatsappApiUrl().trim());
        if (hasText(req.whatsappToken())) cfg.setWhatsappToken(req.whatsappToken().trim());
        if (req.whatsappRecipients() != null) cfg.setWhatsappRecipients(req.whatsappRecipients().trim());

        cfg.setUpdatedAt(Instant.now());
        return toSettingsDto(settingsRepository.save(cfg));
    }

    @PostMapping("/autopilot/run-now")
    public Map<String, Object> runAutoPilotNow(JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        MarketingBlogSettings cfg = getOrCreateSettings(tenant);
        MarketingBlogPost created = autoPilotScheduler.executeAutoPilotForTenant(cfg, Instant.now());
        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("settings", toSettingsDto(settingsRepository.findById(tenant).orElse(cfg)));
        resp.put("createdPost", created != null ? toPostDto(created) : null);
        return resp;
    }

    private MarketingBlogSettings getOrCreateSettings(UUID tenantId) {
        return settingsRepository.findById(tenantId)
                .orElseGet(() -> settingsRepository.save(new MarketingBlogSettings(tenantId)));
    }

    private Map<String, Object> toPostDto(MarketingBlogPost p) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", p.getId().toString());
        m.put("title", p.getTitle());
        m.put("slug", p.getSlug());
        m.put("metaDescription", p.getMetaDescription() != null ? p.getMetaDescription() : "");
        m.put("tags", p.getTags() != null ? p.getTags() : "");
        m.put("topicPrompt", p.getTopicPrompt() != null ? p.getTopicPrompt() : "");
        m.put("sourcesSummary", p.getSourcesSummary() != null ? p.getSourcesSummary() : "");
        m.put("htmlContent", p.getHtmlContent());
        m.put("markdownContent", p.getMarkdownContent() != null ? p.getMarkdownContent() : "");
        m.put("linkedinCopy", p.getLinkedinCopy() != null ? p.getLinkedinCopy() : "");
        m.put("redditTitle", p.getRedditTitle() != null ? p.getRedditTitle() : "");
        m.put("redditCopy", p.getRedditCopy() != null ? p.getRedditCopy() : "");
        m.put("whatsappCopy", p.getWhatsappCopy() != null ? p.getWhatsappCopy() : "");
        m.put("targetChannels", BlogPublishingService.parseChannelList(p.getTargetChannels()));
        m.put("status", p.getStatus());
        m.put("scheduledAt", p.getScheduledAt() != null ? p.getScheduledAt().toString() : null);
        m.put("publishedAt", p.getPublishedAt() != null ? p.getPublishedAt().toString() : null);
        m.put("publicUrl", p.getPublicUrl() != null ? p.getPublicUrl() : publishingService.buildBuiltinPublicUrl(p.getSlug()));
        m.put("coverImageUrl", p.getCoverImageUrl() != null ? p.getCoverImageUrl() : "");
        m.put("coverImagePrompt", p.getCoverImagePrompt() != null ? p.getCoverImagePrompt() : "");
        m.put("updatedAt", p.getUpdatedAt() != null ? p.getUpdatedAt().toString() : "");
        m.put("autoGenerated", p.isAutoGenerated());
        m.put("createdAt", p.getCreatedAt() != null ? p.getCreatedAt().toString() : "");
        m.put("publishResults", parseJsonMap(p.getPublishResultsJson()));
        return m;
    }

    private Map<String, Object> toSettingsDto(MarketingBlogSettings s) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("autoPilotEnabled", s.isAutoPilotEnabled());
        m.put("frequencyHours", s.getFrequencyHours());
        m.put("autoPublish", s.isAutoPublish());
        m.put("defaultTone", s.getDefaultTone());
        m.put("targetChannels", BlogPublishingService.parseChannelList(s.getTargetChannels()));
        m.put("websiteMode", s.getWebsiteMode());
        m.put("websiteApiUrl", s.getWebsiteApiUrl() != null ? s.getWebsiteApiUrl() : "");
        m.put("websiteUsername", s.getWebsiteUsername() != null ? s.getWebsiteUsername() : "");
        m.put("hasWebsiteSecret", hasText(s.getWebsiteSecret()));
        m.put("hasLinkedinToken", hasText(s.getLinkedinAccessToken()));
        m.put("linkedinAuthorUrn", s.getLinkedinAuthorUrn() != null ? s.getLinkedinAuthorUrn() : "");
        m.put("redditClientId", s.getRedditClientId() != null ? s.getRedditClientId() : "");
        m.put("hasRedditSecret", hasText(s.getRedditClientSecret()));
        m.put("redditUsername", s.getRedditUsername() != null ? s.getRedditUsername() : "");
        m.put("hasRedditPassword", hasText(s.getRedditPassword()));
        m.put("redditSubreddit", s.getRedditSubreddit() != null ? s.getRedditSubreddit() : "");
        m.put("whatsappMode", s.getWhatsappMode());
        m.put("whatsappApiUrl", s.getWhatsappApiUrl() != null ? s.getWhatsappApiUrl() : "");
        m.put("hasWhatsappToken", hasText(s.getWhatsappToken()));
        m.put("whatsappRecipients", s.getWhatsappRecipients() != null ? s.getWhatsappRecipients() : "");
        m.put("nextRunAt", s.getNextRunAt() != null ? s.getNextRunAt().toString() : null);
        m.put("lastRunAt", s.getLastRunAt() != null ? s.getLastRunAt().toString() : null);
        m.put("lastRunStatus", s.getLastRunStatus() != null ? s.getLastRunStatus() : "");
        return m;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> parseJsonMap(String raw) {
        if (raw == null || raw.isBlank()) return Map.of();
        try {
            return objectMapper.readValue(raw, Map.class);
        } catch (Exception e) {
            return Map.of();
        }
    }

    private static Instant parseInstantOrNull(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            return Instant.parse(raw.trim());
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid ISO-8601 timestamp: " + raw);
        }
    }

    private static boolean hasText(String s) {
        return s != null && !s.isBlank();
    }

    private UUID tenantId(JwtAuthenticationToken auth) {
        try {
            return UUID.fromString(auth.getToken().getClaimAsString("tenant_id"));
        } catch (RuntimeException e) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Token has no valid tenant_id claim");
        }
    }
}
