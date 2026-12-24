package com.example.agentic_ai_platform.marketing.service;

import com.example.agentic_ai_platform.marketing.entity.MarketingBlogPost;
import com.example.agentic_ai_platform.marketing.entity.MarketingBlogSettings;
import com.example.agentic_ai_platform.marketing.repository.MarketingBlogPostRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingBlogSettingsRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Periodically dispatches scheduled blog posts and auto-generates/publishes fresh blogs
 * for tenants that have Blog Auto-Pilot enabled.
 */
@Component
public class BlogAutoPilotScheduler {

    private static final Logger log = LoggerFactory.getLogger(BlogAutoPilotScheduler.class);

    private final MarketingBlogPostRepository postRepository;
    private final MarketingBlogSettingsRepository settingsRepository;
    private final BlogGenerationService generationService;
    private final BlogPublishingService publishingService;

    public BlogAutoPilotScheduler(
            MarketingBlogPostRepository postRepository,
            MarketingBlogSettingsRepository settingsRepository,
            BlogGenerationService generationService,
            BlogPublishingService publishingService) {
        this.postRepository = postRepository;
        this.settingsRepository = settingsRepository;
        this.generationService = generationService;
        this.publishingService = publishingService;
    }

    @Scheduled(fixedDelay = 60_000L, initialDelay = 30_000L)
    public void runCycle() {
        Instant now = Instant.now();

        // 1. Publish explicitly scheduled posts whose time has arrived
        List<MarketingBlogPost> duePosts = postRepository.findByStatusAndScheduledAtLessThanEqual("SCHEDULED", now);
        for (MarketingBlogPost post : duePosts) {
            try {
                MarketingBlogSettings cfg = settingsRepository.findById(post.getTenantId())
                        .orElse(new MarketingBlogSettings(post.getTenantId()));
                publishingService.publishPost(post, cfg, BlogPublishingService.parseChannelList(post.getTargetChannels()));
                log.info("Auto-published scheduled blog post {} ({})", post.getId(), post.getSlug());
            } catch (Exception e) {
                log.error("Scheduled blog publish failed for {}: {}", post.getId(), e.getMessage(), e);
                post.setStatus("FAILED");
                post.setUpdatedAt(Instant.now());
                postRepository.save(post);
            }
        }

        // 2. Run Auto-Pilot creation & publishing for enabled tenants
        List<MarketingBlogSettings> enabledTenants = settingsRepository.findByAutoPilotEnabledTrue();
        for (MarketingBlogSettings cfg : enabledTenants) {
            if (cfg.getNextRunAt() != null && cfg.getNextRunAt().isAfter(now)) {
                continue;
            }
            executeAutoPilotForTenant(cfg, now);
        }
    }

    public MarketingBlogPost executeAutoPilotForTenant(MarketingBlogSettings cfg, Instant now) {
        int hours = Math.max(1, cfg.getFrequencyHours());
        cfg.setNextRunAt(now.plus(hours, ChronoUnit.HOURS));
        cfg.setLastRunAt(now);
        try {
            MarketingBlogPost created = generationService.generateAndSavePost(
                    cfg.getTenantId(),
                    null,
                    cfg.getDefaultTone(),
                    BlogPublishingService.parseChannelList(cfg.getTargetChannels()),
                    cfg.isAutoPublish(),
                    null,
                    true
            );
            cfg.setLastRunStatus("Created & " + created.getStatus().toLowerCase() + ": " + created.getTitle());
            cfg.setUpdatedAt(Instant.now());
            settingsRepository.save(cfg);
            return created;
        } catch (Exception e) {
            log.error("Auto-Pilot blog cycle failed for tenant {}: {}", cfg.getTenantId(), e.getMessage(), e);
            cfg.setLastRunStatus("Failed: " + e.getMessage());
            cfg.setUpdatedAt(Instant.now());
            settingsRepository.save(cfg);
            return null;
        }
    }
}
