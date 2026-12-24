package com.example.agentic_ai_platform.marketing.repository;

import com.example.agentic_ai_platform.marketing.entity.MarketingLeadInteraction;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface MarketingLeadInteractionRepository extends JpaRepository<MarketingLeadInteraction, UUID> {
    List<MarketingLeadInteraction> findAllByTenantIdAndLeadIdOrderByCreatedAtDesc(UUID tenantId, UUID leadId);
    List<MarketingLeadInteraction> findAllByTenantIdOrderByCreatedAtDesc(UUID tenantId);
    void deleteAllByTenantIdAndLeadId(UUID tenantId, UUID leadId);
}
