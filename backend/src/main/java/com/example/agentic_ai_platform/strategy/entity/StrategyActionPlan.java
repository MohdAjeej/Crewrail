package com.example.agentic_ai_platform.strategy.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "strat_action_plans")
public class StrategyActionPlan {

    @Id
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "goal_id")
    private UUID goalId;

    @Column(nullable = false, length = 260)
    private String title;

    @Column(nullable = false, length = 120)
    private String stream = "Lead Generation";

    @Column(nullable = false, length = 20)
    private String priority = "HIGH";

    @Column(name = "lead_owner", length = 160)
    private String leadOwner;

    @Column(name = "raci_r", length = 120)
    private String raciR;

    @Column(name = "raci_a", length = 120)
    private String raciA;

    @Column(name = "raci_c", length = 120)
    private String raciC;

    @Column(name = "raci_i", length = 120)
    private String raciI;

    @Column(nullable = false, length = 30)
    private String status = "IN_EXECUTION";

    @Column(name = "start_date", length = 40)
    private String startDate;

    @Column(name = "target_date", length = 40)
    private String targetDate;

    @Column(length = 80)
    private String budget;

    @Column(length = 220)
    private String kpi;

    @Column(name = "linked_module", length = 80)
    private String linkedModule;

    @Column(name = "steps_json", columnDefinition = "LONGTEXT")
    private String stepsJson;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected StrategyActionPlan() {}

    public StrategyActionPlan(UUID id, UUID tenantId, String title) {
        this.id = id;
        this.tenantId = tenantId;
        this.title = title;
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    public UUID getId() { return id; }
    public UUID getTenantId() { return tenantId; }
    public UUID getGoalId() { return goalId; }
    public void setGoalId(UUID goalId) { this.goalId = goalId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getStream() { return stream; }
    public void setStream(String stream) { this.stream = stream; }
    public String getPriority() { return priority; }
    public void setPriority(String priority) { this.priority = priority; }
    public String getLeadOwner() { return leadOwner; }
    public void setLeadOwner(String leadOwner) { this.leadOwner = leadOwner; }
    public String getRaciR() { return raciR; }
    public void setRaciR(String raciR) { this.raciR = raciR; }
    public String getRaciA() { return raciA; }
    public void setRaciA(String raciA) { this.raciA = raciA; }
    public String getRaciC() { return raciC; }
    public void setRaciC(String raciC) { this.raciC = raciC; }
    public String getRaciI() { return raciI; }
    public void setRaciI(String raciI) { this.raciI = raciI; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getStartDate() { return startDate; }
    public void setStartDate(String startDate) { this.startDate = startDate; }
    public String getTargetDate() { return targetDate; }
    public void setTargetDate(String targetDate) { this.targetDate = targetDate; }
    public String getBudget() { return budget; }
    public void setBudget(String budget) { this.budget = budget; }
    public String getKpi() { return kpi; }
    public void setKpi(String kpi) { this.kpi = kpi; }
    public String getLinkedModule() { return linkedModule; }
    public void setLinkedModule(String linkedModule) { this.linkedModule = linkedModule; }
    public String getStepsJson() { return stepsJson; }
    public void setStepsJson(String stepsJson) { this.stepsJson = stepsJson; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}

