package com.example.agentic_ai_platform.marketing.repository;

import com.example.agentic_ai_platform.marketing.entity.MarketingMediaJob;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface MarketingMediaJobRepository extends JpaRepository<MarketingMediaJob, UUID> {
    List<MarketingMediaJob> findAllByTenantIdOrderByCreatedAtDesc(UUID tenantId);
    Optional<MarketingMediaJob> findByJobIdAndTenantId(UUID jobId, UUID tenantId);
}
