package com.example.agentic_ai_platform.marketing.repository;

import com.example.agentic_ai_platform.marketing.entity.MarketingEmailTemplate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface MarketingEmailTemplateRepository extends JpaRepository<MarketingEmailTemplate, UUID> {
    @Query("SELECT t FROM MarketingEmailTemplate t WHERE t.tenantId IS NULL OR t.tenantId = :tenantId ORDER BY t.createdAt DESC")
    List<MarketingEmailTemplate> findVisibleForTenant(@Param("tenantId") UUID tenantId);
}
