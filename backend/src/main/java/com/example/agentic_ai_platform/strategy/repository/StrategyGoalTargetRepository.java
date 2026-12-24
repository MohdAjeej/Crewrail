package com.example.agentic_ai_platform.strategy.repository;

import com.example.agentic_ai_platform.strategy.entity.StrategyGoalTarget;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StrategyGoalTargetRepository extends JpaRepository<StrategyGoalTarget, UUID> {
    List<StrategyGoalTarget> findAllByTenantIdOrderByCreatedAtAsc(UUID tenantId);
    List<StrategyGoalTarget> findAllByGoalIdAndTenantIdOrderByCreatedAtAsc(UUID goalId, UUID tenantId);
    Optional<StrategyGoalTarget> findByIdAndTenantId(UUID id, UUID tenantId);
    void deleteAllByGoalIdAndTenantId(UUID goalId, UUID tenantId);
}

