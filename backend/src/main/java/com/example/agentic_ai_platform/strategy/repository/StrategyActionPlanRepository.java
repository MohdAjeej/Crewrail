package com.example.agentic_ai_platform.strategy.repository;

import com.example.agentic_ai_platform.strategy.entity.StrategyActionPlan;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StrategyActionPlanRepository extends JpaRepository<StrategyActionPlan, UUID> {
    List<StrategyActionPlan> findAllByTenantIdOrderByCreatedAtDesc(UUID tenantId);
    Optional<StrategyActionPlan> findByIdAndTenantId(UUID id, UUID tenantId);
}

