package com.example.agentic_ai_platform.strategy.repository;

import com.example.agentic_ai_platform.strategy.entity.StrategyGoal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StrategyGoalRepository extends JpaRepository<StrategyGoal, UUID> {
    List<StrategyGoal> findAllByTenantIdOrderByCreatedAtDesc(UUID tenantId);
    Optional<StrategyGoal> findByIdAndTenantId(UUID id, UUID tenantId);
}

