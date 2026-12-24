package com.example.agentic_ai_platform.marketing.repository;

import com.example.agentic_ai_platform.marketing.entity.MarketingLeadCategory;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface MarketingLeadCategoryRepository extends JpaRepository<MarketingLeadCategory, UUID> {
    List<MarketingLeadCategory> findAllByTenantIdOrderByCreatedAtAsc(UUID tenantId);
    Optional<MarketingLeadCategory> findByIdAndTenantId(UUID id, UUID tenantId);
    boolean existsByTenantIdAndNameIgnoreCase(UUID tenantId, String name);
}
