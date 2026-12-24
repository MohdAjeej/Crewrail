package com.example.agentic_ai_platform.marketing.repository;

import com.example.agentic_ai_platform.marketing.entity.ScrapedLead;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ScrapedLeadRepository extends JpaRepository<ScrapedLead, UUID> {
    List<ScrapedLead> findAllByTenantIdOrderByCreatedAtDesc(UUID tenantId);
    Optional<ScrapedLead> findByIdAndTenantId(UUID id, UUID tenantId);
    boolean existsByTenantIdAndExternalKey(UUID tenantId, String externalKey);
    long countByTenantId(UUID tenantId);
    void deleteAllByTenantId(UUID tenantId);
}
