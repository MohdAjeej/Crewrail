package com.example.agentic_ai_platform.marketing.repository;

import com.example.agentic_ai_platform.marketing.entity.MarketingCampaign;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface MarketingCampaignRepository extends JpaRepository<MarketingCampaign, UUID> {
    List<MarketingCampaign> findAllByTenantIdOrderByDispatchedAtDesc(UUID tenantId);
    Optional<MarketingCampaign> findByCampaignIdAndTenantId(UUID campaignId, UUID tenantId);
}
