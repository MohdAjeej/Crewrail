package com.example.agentic_ai_platform.marketing.repository;

import com.example.agentic_ai_platform.marketing.entity.MarketingBlogPost;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MarketingBlogPostRepository extends JpaRepository<MarketingBlogPost, UUID> {
    List<MarketingBlogPost> findAllByTenantIdOrderByCreatedAtDesc(UUID tenantId);
    Optional<MarketingBlogPost> findByIdAndTenantId(UUID id, UUID tenantId);
    Optional<MarketingBlogPost> findBySlug(String slug);
    Optional<MarketingBlogPost> findBySlugAndStatusIn(String slug, Collection<String> statuses);
    List<MarketingBlogPost> findByStatusInOrderByPublishedAtDesc(Collection<String> statuses);
    List<MarketingBlogPost> findByStatusAndScheduledAtLessThanEqual(String status, Instant now);
    boolean existsBySlug(String slug);
}
