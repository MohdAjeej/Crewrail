package com.example.agentic_ai_platform.marketing.repository;

import com.example.agentic_ai_platform.marketing.entity.MarketingLinkedInAccount;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MarketingLinkedInAccountRepository extends JpaRepository<MarketingLinkedInAccount, UUID> {
    List<MarketingLinkedInAccount> findAllByTenantIdOrderByCreatedAtAsc(UUID tenantId);
    Optional<MarketingLinkedInAccount> findByIdAndTenantId(UUID id, UUID tenantId);
    Optional<MarketingLinkedInAccount> findFirstByExternalAccountId(String externalAccountId);
}
