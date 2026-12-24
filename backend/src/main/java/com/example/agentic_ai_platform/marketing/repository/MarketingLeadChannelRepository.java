package com.example.agentic_ai_platform.marketing.repository;

import com.example.agentic_ai_platform.marketing.entity.MarketingLeadChannel;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface MarketingLeadChannelRepository extends JpaRepository<MarketingLeadChannel, UUID> {
    List<MarketingLeadChannel> findAllByTenantIdOrderByCreatedAtAsc(UUID tenantId);
    Optional<MarketingLeadChannel> findByIdAndTenantId(UUID id, UUID tenantId);
    boolean existsByTenantIdAndNameIgnoreCase(UUID tenantId, String name);
}
