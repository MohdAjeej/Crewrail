package com.example.agentic_ai_platform.marketing.repository;

import com.example.agentic_ai_platform.marketing.entity.MarketingLinkedInMessage;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MarketingLinkedInMessageRepository extends JpaRepository<MarketingLinkedInMessage, UUID> {
    List<MarketingLinkedInMessage> findAllByTenantIdAndCampaignIdOrderByCreatedAtAsc(UUID tenantId, UUID campaignId);
    List<MarketingLinkedInMessage> findAllByTenantIdOrderByUpdatedAtDesc(UUID tenantId);
    Optional<MarketingLinkedInMessage> findByIdAndTenantId(UUID id, UUID tenantId);
    Optional<MarketingLinkedInMessage> findFirstByExternalChatId(String externalChatId);
    long deleteAllByTenantIdAndCampaignId(UUID tenantId, UUID campaignId);
}
