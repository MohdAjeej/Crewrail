package com.example.agentic_ai_platform.strategy.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "strat_goal_targets")
public class StrategyGoalTarget {

    @Id
    private UUID id;

    @Column(name = "goal_id", nullable = false)
    private UUID goalId;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "metric_name", nullable = false, length = 220)
    private String metricName;

    @Column(name = "target_value", nullable = false)
    private double targetValue = 100;

    @Column(name = "current_value", nullable = false)
    private double currentValue = 0;

    @Column(nullable = false, length = 40)
    private String unit = "Count";

    @Column(name = "metric_source", nullable = false, length = 60)
    private String metricSource = "MANUAL";

    @Column(length = 40)
    private String deadline;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected StrategyGoalTarget() {}

    public StrategyGoalTarget(UUID id, UUID goalId, UUID tenantId, String metricName) {
        this.id = id;
        this.goalId = goalId;
        this.tenantId = tenantId;
        this.metricName = metricName;
        this.createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public UUID getGoalId() { return goalId; }
    public UUID getTenantId() { return tenantId; }
    public String getMetricName() { return metricName; }
    public void setMetricName(String metricName) { this.metricName = metricName; }
    public double getTargetValue() { return targetValue; }
    public void setTargetValue(double targetValue) { this.targetValue = targetValue; }
    public double getCurrentValue() { return currentValue; }
    public void setCurrentValue(double currentValue) { this.currentValue = currentValue; }
    public String getUnit() { return unit; }
    public void setUnit(String unit) { this.unit = unit; }
    public String getMetricSource() { return metricSource; }
    public void setMetricSource(String metricSource) { this.metricSource = metricSource; }
    public String getDeadline() { return deadline; }
    public void setDeadline(String deadline) { this.deadline = deadline; }
    public Instant getCreatedAt() { return createdAt; }
}

