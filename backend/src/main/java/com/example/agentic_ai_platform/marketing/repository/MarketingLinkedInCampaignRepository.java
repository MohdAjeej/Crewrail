package com.example.agentic_ai_platform.marketing.repository;

import com.example.agentic_ai_platform.marketing.entity.MarketingLinkedInCampaign;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MarketingLinkedInCampaignRepository extends JpaRepository<MarketingLinkedInCampaign, UUID> {
    List<MarketingLinkedInCampaign> findAllByTenantIdOrderByUpdatedAtDesc(UUID tenantId);
    Optional<MarketingLinkedInCampaign> findByIdAndTenantId(UUID id, UUID tenantId);
}
