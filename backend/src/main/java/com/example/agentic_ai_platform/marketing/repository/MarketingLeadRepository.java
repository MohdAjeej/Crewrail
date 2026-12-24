package com.example.agentic_ai_platform.marketing.repository;

import com.example.agentic_ai_platform.marketing.entity.MarketingLead;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface MarketingLeadRepository extends JpaRepository<MarketingLead, UUID> {
    List<MarketingLead> findAllByTenantIdOrderByUpdatedAtDesc(UUID tenantId);
    Optional<MarketingLead> findByIdAndTenantId(UUID id, UUID tenantId);
}
