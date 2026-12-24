package com.example.agentic_ai_platform.strategy.service;

import com.example.agentic_ai_platform.auth.entity.Tenant;
import com.example.agentic_ai_platform.auth.repository.TenantRepository;
import com.example.agentic_ai_platform.marketing.entity.MarketingBlogPost;
import com.example.agentic_ai_platform.marketing.entity.MarketingLead;
import com.example.agentic_ai_platform.marketing.entity.ScrapedLead;
import com.example.agentic_ai_platform.marketing.repository.MarketingBlogPostRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingLeadRepository;
import com.example.agentic_ai_platform.marketing.repository.ScrapedLeadRepository;
import com.example.agentic_ai_platform.marketing.serviceimpl.GroqContentGenerator;
import com.example.agentic_ai_platform.strategy.entity.StrategyActionPlan;
import com.example.agentic_ai_platform.strategy.entity.StrategyGoal;
import com.example.agentic_ai_platform.strategy.entity.StrategyGoalTarget;
import com.example.agentic_ai_platform.strategy.repository.StrategyActionPlanRepository;
import com.example.agentic_ai_platform.strategy.repository.StrategyGoalRepository;
import com.example.agentic_ai_platform.strategy.repository.StrategyGoalTargetRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Multi-tenant service managing Goals, Live-Tracked Targets, and Action Plans
 * strictly isolated per tenant_id, with automatic live metric calculation and Groq AI planning.
 */
@Service
public class StrategyWorkspaceService {

    private static final Logger log = LoggerFactory.getLogger(StrategyWorkspaceService.class);
    private static final Pattern NUMBER_RX = Pattern.compile("\\b(\\d{1,6})\\b");

    private final StrategyGoalRepository goalRepo;
    private final StrategyGoalTargetRepository targetRepo;
    private final StrategyActionPlanRepository planRepo;
    private final MarketingLeadRepository crmLeadRepo;
    private final ScrapedLeadRepository scrapedLeadRepo;
    private final MarketingBlogPostRepository blogRepo;
    private final TenantRepository tenantRepo;
    private final GroqContentGenerator groq;
    private final ObjectMapper objectMapper;

    public StrategyWorkspaceService(
            StrategyGoalRepository goalRepo,
            StrategyGoalTargetRepository targetRepo,
            StrategyActionPlanRepository planRepo,
            MarketingLeadRepository crmLeadRepo,
            ScrapedLeadRepository scrapedLeadRepo,
            MarketingBlogPostRepository blogRepo,
            TenantRepository tenantRepo,
            GroqContentGenerator groq,
            ObjectMapper objectMapper) {
        this.goalRepo = goalRepo;
        this.targetRepo = targetRepo;
        this.planRepo = planRepo;
        this.crmLeadRepo = crmLeadRepo;
        this.scrapedLeadRepo = scrapedLeadRepo;
        this.blogRepo = blogRepo;
        this.tenantRepo = tenantRepo;
        this.groq = groq;
        this.objectMapper = objectMapper;
    }

    public Map<String, Object> getOverview(UUID tenantId) {
        Map<String, Double> liveMetrics = computeLiveMetrics(tenantId);
        List<StrategyGoal> goals = goalRepo.findAllByTenantIdOrderByCreatedAtDesc(tenantId);
        List<StrategyGoalTarget> allTargets = targetRepo.findAllByTenantIdOrderByCreatedAtAsc(tenantId);
        List<StrategyActionPlan> plans = planRepo.findAllByTenantIdOrderByCreatedAtDesc(tenantId);

        Map<UUID, List<StrategyGoalTarget>> targetsByGoal = new LinkedHashMap<>();
        for (StrategyGoalTarget t : allTargets) {
            targetsByGoal.computeIfAbsent(t.getGoalId(), k -> new ArrayList<>()).add(t);
        }

        Map<UUID, String> goalTitleById = new LinkedHashMap<>();
        for (StrategyGoal g : goals) {
            goalTitleById.put(g.getId(), g.getTitle());
        }

        List<Map<String, Object>> goalDtos = goals.stream()
                .map(g -> toGoalDto(g, targetsByGoal.getOrDefault(g.getId(), List.of()), liveMetrics))
                .toList();
        List<Map<String, Object>> planDtos = plans.stream()
                .map(p -> toPlanDto(p, goalTitleById))
                .toList();

        Tenant t = tenantRepo.findById(tenantId).orElse(null);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("workspaceName", t != null ? t.getName() : "Workspace");
        out.put("workspaceSlug", t != null && t.getSlug() != null ? t.getSlug() : "");
        out.put("liveMetrics", liveMetrics);
        out.put("goals", goalDtos);
        out.put("actionPlans", planDtos);
        return out;
    }

    @Transactional
    public Map<String, Object> createGoal(UUID tenantId, Map<String, Object> body) {
        String title = clip(str(body.get("title")), 250);
        if (title.isBlank()) throw new IllegalArgumentException("Goal title is required");

        StrategyGoal g = new StrategyGoal(UUID.randomUUID(), tenantId, title);
        if (hasText(body.get("pillar"))) g.setPillar(clip(str(body.get("pillar")), 110));
        if (hasText(body.get("description"))) g.setDescription(str(body.get("description")));
        if (hasText(body.get("ownerName"))) g.setOwnerName(clip(str(body.get("ownerName")), 150));
        if (hasText(body.get("startDate"))) g.setStartDate(clip(str(body.get("startDate")), 38));
        if (hasText(body.get("targetDate"))) g.setTargetDate(clip(str(body.get("targetDate")), 38));
        if (hasText(body.get("budget"))) g.setBudget(clip(str(body.get("budget")), 75));
        if (hasText(body.get("priority"))) g.setPriority(clip(str(body.get("priority")).toUpperCase(Locale.ROOT), 18));
        if (hasText(body.get("status"))) g.setStatus(clip(str(body.get("status")).toUpperCase(Locale.ROOT), 28));
        g.setUpdatedAt(Instant.now());
        goalRepo.save(g);

        List<StrategyGoalTarget> createdTargets = new ArrayList<>();
        Object rawTargets = body.get("targets");
        if (rawTargets instanceof List<?> list) {
            for (Object item : list) {
                if (item instanceof Map<?, ?> m) {
                    String metricName = str(m.get("metricName"));
                    if (metricName.isBlank()) continue;
                    createdTargets.add(targetRepo.save(buildTargetEntity(g.getId(), tenantId, m)));
                }
            }
        }
        return toGoalDto(g, createdTargets, computeLiveMetrics(tenantId));
    }

    @Transactional
    public Map<String, Object> updateGoal(UUID tenantId, UUID goalId, Map<String, Object> body) {
        StrategyGoal g = goalRepo.findByIdAndTenantId(goalId, tenantId)
                .orElseThrow(() -> new IllegalArgumentException("Goal not found"));
        if (hasText(body.get("title"))) g.setTitle(clip(str(body.get("title")), 250));
        if (hasText(body.get("pillar"))) g.setPillar(clip(str(body.get("pillar")), 110));
        if (body.containsKey("description")) g.setDescription(str(body.get("description")));
        if (body.containsKey("ownerName")) g.setOwnerName(clip(str(body.get("ownerName")), 150));
        if (body.containsKey("startDate")) g.setStartDate(clip(str(body.get("startDate")), 38));
        if (body.containsKey("targetDate")) g.setTargetDate(clip(str(body.get("targetDate")), 38));
        if (body.containsKey("budget")) g.setBudget(clip(str(body.get("budget")), 75));
        if (hasText(body.get("priority"))) g.setPriority(clip(str(body.get("priority")).toUpperCase(Locale.ROOT), 18));
        if (hasText(body.get("status"))) g.setStatus(clip(str(body.get("status")).toUpperCase(Locale.ROOT), 28));
        g.setUpdatedAt(Instant.now());
        goalRepo.save(g);

        List<StrategyGoalTarget> targets = targetRepo.findAllByGoalIdAndTenantIdOrderByCreatedAtAsc(goalId, tenantId);
        return toGoalDto(g, targets, computeLiveMetrics(tenantId));
    }

    @Transactional
    public void deleteGoal(UUID tenantId, UUID goalId) {
        StrategyGoal g = goalRepo.findByIdAndTenantId(goalId, tenantId)
                .orElseThrow(() -> new IllegalArgumentException("Goal not found"));
        targetRepo.deleteAllByGoalIdAndTenantId(goalId, tenantId);
        goalRepo.delete(g);
    }

    @Transactional
    public Map<String, Object> addTarget(UUID tenantId, UUID goalId, Map<String, Object> body) {
        goalRepo.findByIdAndTenantId(goalId, tenantId)
                .orElseThrow(() -> new IllegalArgumentException("Goal not found"));
        String metricName = str(body.get("metricName"));
        if (metricName.isBlank()) throw new IllegalArgumentException("Target metric name is required");
        StrategyGoalTarget saved = targetRepo.save(buildTargetEntity(goalId, tenantId, body));
        return toTargetDto(saved, computeLiveMetrics(tenantId));
    }

    @Transactional
    public Map<String, Object> updateTarget(UUID tenantId, UUID targetId, Map<String, Object> body) {
        StrategyGoalTarget t = targetRepo.findByIdAndTenantId(targetId, tenantId)
                .orElseThrow(() -> new IllegalArgumentException("Target not found"));
        if (hasText(body.get("metricName"))) t.setMetricName(clip(str(body.get("metricName")), 210));
        if (body.get("targetValue") != null) t.setTargetValue(Math.max(1, num(body.get("targetValue"), t.getTargetValue())));
        if (body.get("currentValue") != null) t.setCurrentValue(Math.max(0, num(body.get("currentValue"), t.getCurrentValue())));
        if (hasText(body.get("unit"))) t.setUnit(clip(str(body.get("unit")), 38));
        if (hasText(body.get("metricSource"))) t.setMetricSource(normalizeMetricSource(str(body.get("metricSource"))));
        if (body.containsKey("deadline")) t.setDeadline(clip(str(body.get("deadline")), 38));
        StrategyGoalTarget saved = targetRepo.save(t);
        return toTargetDto(saved, computeLiveMetrics(tenantId));
    }

    @Transactional
    public void deleteTarget(UUID tenantId, UUID targetId) {
        targetRepo.findByIdAndTenantId(targetId, tenantId).ifPresent(targetRepo::delete);
    }

    @Transactional
    public Map<String, Object> createActionPlan(UUID tenantId, Map<String, Object> body) {
        String title = str(body.get("title"));
        if (title.isBlank()) throw new IllegalArgumentException("Action plan title is required");

        StrategyActionPlan p = new StrategyActionPlan(UUID.randomUUID(), tenantId, title);
        applyPlanFields(p, body, tenantId);
        p.setUpdatedAt(Instant.now());
        StrategyActionPlan saved = planRepo.save(p);
        return toPlanDto(saved, loadGoalTitleMap(tenantId));
    }

    @Transactional
    public Map<String, Object> updateActionPlan(UUID tenantId, UUID planId, Map<String, Object> body) {
        StrategyActionPlan p = planRepo.findByIdAndTenantId(planId, tenantId)
                .orElseThrow(() -> new IllegalArgumentException("Action plan not found"));
        applyPlanFields(p, body, tenantId);
        p.setUpdatedAt(Instant.now());
        StrategyActionPlan saved = planRepo.save(p);
        return toPlanDto(saved, loadGoalTitleMap(tenantId));
    }

    @Transactional
    public void deleteActionPlan(UUID tenantId, UUID planId) {
        planRepo.findByIdAndTenantId(planId, tenantId).ifPresent(planRepo::delete);
    }

    @Transactional
    public Map<String, Object> generateWithAi(UUID tenantId, String userObjective) {
        Tenant t = tenantRepo.findById(tenantId).orElse(null);
        String wsName = t != null ? t.getName() : "Workspace";
        String wsDesc = t != null && t.getBrandSubtitle() != null ? t.getBrandSubtitle() : "Marketing & Growth";
        String objective = (userObjective != null && !userObjective.isBlank())
                ? userObjective.trim()
                : ("Grow qualified leads, outreach conversions, and published content for " + wsName);

        String sys = "You are a business growth & marketing strategist designing a Goal, measurable numeric Targets, and a tactical Plan of Action specifically for the workspace \""
                + wsName + "\" (" + wsDesc + "). "
                + "Available live auto-metrics on this website: AUTO_CRM_TOTAL_LEADS, AUTO_CRM_HOT_LEADS, AUTO_CRM_WON_DEALS, AUTO_CRM_BUY_LEADS, AUTO_CRM_RENT_LEADS, AUTO_SCRAPED_BUY, AUTO_SCRAPED_RENT, AUTO_BLOGS_PUBLISHED, MANUAL. "
                + "Available linked modules: marketing.leads, marketing.scraper, marketing.studio, marketing.linkedin, marketing.blogStudio, marketing.proposals. "
                + "Keep goal.title under 120 chars, targetDate as short YYYY-MM-DD (under 20 chars), deadline under 25 chars, unit under 20 chars, and targetValue as a plain number. "
                + "Return ONLY JSON: {\"goal\":{\"title\":\"...\",\"pillar\":\"Revenue & Sales|Lead Generation|Outreach & Conversions|Brand & Content|Operations\",\"description\":\"...\",\"ownerName\":\"...\",\"priority\":\"HIGH|CRITICAL\",\"targetDate\":\"2027-03-31\",\"budget\":\"...\"},"
                + "\"targets\":[{\"metricName\":\"...\",\"targetValue\":50,\"unit\":\"Leads|Deals|Blogs|Bookings\",\"metricSource\":\"AUTO_... or MANUAL\",\"deadline\":\"Q1 2027\"}],"
                + "\"actionPlan\":{\"title\":\"...\",\"stream\":\"Lead Generation|Outreach & Sales|Content & SEO|Proposals & Closing\",\"priority\":\"HIGH|CRITICAL\",\"leadOwner\":\"...\",\"kpi\":\"...\",\"linkedModule\":\"marketing.leads|marketing.scraper|marketing.blogStudio|marketing.studio|marketing.linkedin|marketing.proposals\",\"steps\":[{\"step\":\"...\",\"dueDate\":\"2027-01-15\",\"assignee\":\"...\"}]}}.";

        JsonNode json;
        try {
            json = groq.generateStructuredJson(sys, "Business Objective:\n" + clip(objective, 2500));
        } catch (Exception e) {
            log.warn("Groq AI goal generation failed for tenant {}, using smart fallback: {}", tenantId, e.getMessage());
            json = buildFallbackAiJson(wsName, objective);
        }

        String today = Instant.now().toString().substring(0, 10);
        JsonNode gNode = json != null ? json.path("goal") : objectMapper.createObjectNode();
        String fallbackTitle = summarizeTitle(objective, wsName);
        StrategyGoal goal = new StrategyGoal(UUID.randomUUID(), tenantId,
                clip(nonBlankOr(gNode.path("title").asText(""), fallbackTitle), 250));
        goal.setPillar(clip(nonBlankOr(gNode.path("pillar").asText(""), "Revenue & Sales"), 110));
        goal.setDescription(nonBlankOr(gNode.path("description").asText(""), objective));
        goal.setOwnerName(clip(nonBlankOr(gNode.path("ownerName").asText(""), wsName + " Lead"), 150));
        goal.setStartDate(today);
        goal.setTargetDate(clip(nonBlankOr(gNode.path("targetDate").asText(""), "2027-12-31"), 38));
        goal.setBudget(clip(nonBlankOr(gNode.path("budget").asText(""), "$5,000"), 75));
        goal.setPriority(clip(nonBlankOr(gNode.path("priority").asText(""), "HIGH").toUpperCase(Locale.ROOT), 18));
        goalRepo.save(goal);

        int savedTargets = 0;
        JsonNode tArr = json != null ? json.path("targets") : null;
        if (tArr != null && tArr.isArray()) {
            for (JsonNode tn : tArr) {
                String mn = clip(tn.path("metricName").asText("").trim(), 210);
                if (mn.isBlank()) continue;
                StrategyGoalTarget tgt = new StrategyGoalTarget(UUID.randomUUID(), goal.getId(), tenantId, mn);
                double tv = tn.path("targetValue").isNumber()
                        ? tn.path("targetValue").asDouble(25)
                        : num(tn.path("targetValue").asText("25"), 25);
                tgt.setTargetValue(Math.max(1, tv));
                tgt.setUnit(clip(nonBlankOr(tn.path("unit").asText(""), "Count"), 38));
                tgt.setMetricSource(normalizeMetricSource(tn.path("metricSource").asText("MANUAL")));
                tgt.setDeadline(clip(nonBlankOr(tn.path("deadline").asText(""), "Q1 2027"), 38));
                targetRepo.save(tgt);
                savedTargets++;
            }
        }
        if (savedTargets == 0) {
            double inferred = extractFirstTargetNumber(objective, 50);
            StrategyGoalTarget fallbackTgt = new StrategyGoalTarget(UUID.randomUUID(), goal.getId(), tenantId, clip("Target Goal: " + fallbackTitle, 210));
            fallbackTgt.setTargetValue(inferred);
            fallbackTgt.setUnit("Deals");
            fallbackTgt.setMetricSource("AUTO_CRM_WON_DEALS");
            fallbackTgt.setDeadline("2027-12-31");
            targetRepo.save(fallbackTgt);
        }

        JsonNode pNode = json != null ? json.path("actionPlan") : objectMapper.createObjectNode();
        StrategyActionPlan plan = new StrategyActionPlan(UUID.randomUUID(), tenantId,
                clip(nonBlankOr(pNode.path("title").asText(""), "Action Plan: " + goal.getTitle()), 250));
        plan.setGoalId(goal.getId());
        plan.setStream(clip(nonBlankOr(pNode.path("stream").asText(""), "Lead Generation"), 110));
        plan.setPriority(clip(nonBlankOr(pNode.path("priority").asText(""), "HIGH").toUpperCase(Locale.ROOT), 18));
        plan.setLeadOwner(clip(nonBlankOr(pNode.path("leadOwner").asText(""), wsName + " Team"), 150));
        plan.setRaciR(clip(wsName + " Ops", 110));
        plan.setRaciA(clip(plan.getLeadOwner(), 110));
        plan.setRaciC("Leadership");
        plan.setRaciI("Stakeholders");
        plan.setStatus("IN_EXECUTION");
        plan.setStartDate(today);
        plan.setTargetDate(clip(goal.getTargetDate(), 38));
        plan.setBudget(clip(goal.getBudget(), 75));
        plan.setKpi(clip(nonBlankOr(pNode.path("kpi").asText(""), "Complete 100% of linked targets"), 210));
        plan.setLinkedModule(clip(nonBlankOr(pNode.path("linkedModule").asText(""), "marketing.leads"), 75));

        List<Map<String, Object>> stepsList = new ArrayList<>();
        JsonNode sArr = pNode.path("steps");
        if (sArr != null && sArr.isArray()) {
            for (JsonNode sn : sArr) {
                if (sn.isTextual()) {
                    String txt = sn.asText("").trim();
                    if (!txt.isBlank()) {
                        stepsList.add(Map.of("step", txt, "done", false, "dueDate", "", "assignee", ""));
                    }
                } else if (sn.isObject()) {
                    String txt = sn.path("step").asText("").trim();
                    if (!txt.isBlank()) {
                        stepsList.add(Map.of(
                                "step", txt,
                                "done", false,
                                "dueDate", clip(sn.path("dueDate").asText(""), 38),
                                "assignee", clip(sn.path("assignee").asText(""), 80)));
                    }
                }
            }
        }
        if (stepsList.isEmpty()) {
            stepsList.add(Map.of("step", "Launch lead generation & outreach campaign for " + wsName, "done", false, "dueDate", "", "assignee", plan.getLeadOwner()));
            stepsList.add(Map.of("step", "Track HOT leads & follow-ups in Lead Management weekly", "done", false, "dueDate", "", "assignee", plan.getLeadOwner()));
            stepsList.add(Map.of("step", "Publish supporting SEO articles via Blog Studio", "done", false, "dueDate", "", "assignee", "Marketing"));
        }
        try {
            plan.setStepsJson(objectMapper.writeValueAsString(stepsList));
        } catch (Exception ignored) {
            plan.setStepsJson("[]");
        }
        planRepo.save(plan);

        return getOverview(tenantId);
    }

    public Map<String, Double> computeLiveMetrics(UUID tenantId) {
        List<MarketingLead> crm = crmLeadRepo.findAllByTenantIdOrderByUpdatedAtDesc(tenantId);
        List<ScrapedLead> scraped = scrapedLeadRepo.findAllByTenantIdOrderByCreatedAtDesc(tenantId);
        List<MarketingBlogPost> blogs = blogRepo.findAllByTenantIdOrderByCreatedAtDesc(tenantId);

        double crmTotal = crm.size();
        double crmHot = crm.stream().filter(l -> "HOT".equalsIgnoreCase(l.getStatus())).count();
        double crmWon = crm.stream().filter(l -> "WON".equalsIgnoreCase(l.getPipeline())).count();
        double crmBuy = crm.stream().filter(l -> {
            String txt = ((l.getDesignation() != null ? l.getDesignation() : "") + " "
                    + (l.getInterest() != null ? l.getInterest() : "")).toUpperCase(Locale.ROOT);
            return txt.contains("BUY") || txt.contains("INVEST");
        }).count();
        double crmRent = crm.stream().filter(l -> {
            String txt = ((l.getDesignation() != null ? l.getDesignation() : "") + " "
                    + (l.getInterest() != null ? l.getInterest() : "")).toUpperCase(Locale.ROOT);
            return txt.contains("RENT");
        }).count();

        double scrapedTotal = scraped.size();
        double scrapedBuy = scraped.stream().filter(s -> "BUY".equalsIgnoreCase(s.getIntentType()) || "INVEST".equalsIgnoreCase(s.getIntentType())).count();
        double scrapedRent = scraped.stream().filter(s -> "RENT".equalsIgnoreCase(s.getIntentType())).count();
        double blogsLive = blogs.stream().filter(b -> "PUBLISHED".equalsIgnoreCase(b.getStatus()) || "PARTIAL".equalsIgnoreCase(b.getStatus())).count();

        Map<String, Double> m = new LinkedHashMap<>();
        m.put("AUTO_CRM_TOTAL_LEADS", crmTotal);
        m.put("AUTO_CRM_HOT_LEADS", crmHot);
        m.put("AUTO_CRM_WON_DEALS", crmWon);
        m.put("AUTO_CRM_BUY_LEADS", crmBuy);
        m.put("AUTO_CRM_RENT_LEADS", crmRent);
        m.put("AUTO_SCRAPED_TOTAL", scrapedTotal);
        m.put("AUTO_SCRAPED_BUY", scrapedBuy);
        m.put("AUTO_SCRAPED_RENT", scrapedRent);
        m.put("AUTO_BLOGS_PUBLISHED", blogsLive);
        return m;
    }

    private StrategyGoalTarget buildTargetEntity(UUID goalId, UUID tenantId, Map<?, ?> m) {
        StrategyGoalTarget t = new StrategyGoalTarget(UUID.randomUUID(), goalId, tenantId, clip(str(m.get("metricName")), 210));
        t.setTargetValue(Math.max(1, num(m.get("targetValue"), 50)));
        t.setCurrentValue(Math.max(0, num(m.get("currentValue"), 0)));
        if (hasText(m.get("unit"))) t.setUnit(clip(str(m.get("unit")), 38));
        t.setMetricSource(normalizeMetricSource(str(m.get("metricSource"))));
        if (hasText(m.get("deadline"))) t.setDeadline(clip(str(m.get("deadline")), 38));
        return t;
    }

    private void applyPlanFields(StrategyActionPlan p, Map<String, Object> body, UUID tenantId) {
        if (hasText(body.get("title"))) p.setTitle(clip(str(body.get("title")), 250));
        if (hasText(body.get("stream"))) p.setStream(clip(str(body.get("stream")), 110));
        if (hasText(body.get("priority"))) p.setPriority(clip(str(body.get("priority")).toUpperCase(Locale.ROOT), 18));
        if (body.containsKey("leadOwner")) p.setLeadOwner(clip(str(body.get("leadOwner")), 150));
        if (body.containsKey("raciR")) p.setRaciR(clip(str(body.get("raciR")), 110));
        if (body.containsKey("raciA")) p.setRaciA(clip(str(body.get("raciA")), 110));
        if (body.containsKey("raciC")) p.setRaciC(clip(str(body.get("raciC")), 110));
        if (body.containsKey("raciI")) p.setRaciI(clip(str(body.get("raciI")), 110));
        if (hasText(body.get("status"))) p.setStatus(clip(str(body.get("status")).toUpperCase(Locale.ROOT), 28));
        if (body.containsKey("startDate")) p.setStartDate(clip(str(body.get("startDate")), 38));
        if (body.containsKey("targetDate")) p.setTargetDate(clip(str(body.get("targetDate")), 38));
        if (body.containsKey("budget")) p.setBudget(clip(str(body.get("budget")), 75));
        if (body.containsKey("kpi")) p.setKpi(clip(str(body.get("kpi")), 210));
        if (body.containsKey("linkedModule")) p.setLinkedModule(clip(str(body.get("linkedModule")), 75));
        if (body.containsKey("goalId")) {
            String gid = str(body.get("goalId"));
            if (gid.isBlank()) {
                p.setGoalId(null);
            } else {
                UUID parsed = UUID.fromString(gid);
                goalRepo.findByIdAndTenantId(parsed, tenantId)
                        .orElseThrow(() -> new IllegalArgumentException("Goal not found in this workspace"));
                p.setGoalId(parsed);
            }
        }
        if (body.containsKey("steps") && body.get("steps") instanceof List<?>) {
            try {
                p.setStepsJson(objectMapper.writeValueAsString(body.get("steps")));
            } catch (Exception ignored) {}
        }
    }

    private Map<UUID, String> loadGoalTitleMap(UUID tenantId) {
        Map<UUID, String> map = new LinkedHashMap<>();
        for (StrategyGoal g : goalRepo.findAllByTenantIdOrderByCreatedAtDesc(tenantId)) {
            map.put(g.getId(), g.getTitle());
        }
        return map;
    }

    private Map<String, Object> toGoalDto(StrategyGoal g, List<StrategyGoalTarget> targets, Map<String, Double> liveMetrics) {
        List<Map<String, Object>> tDtos = targets.stream().map(t -> toTargetDto(t, liveMetrics)).toList();
        int avgProgress = tDtos.isEmpty() ? 0 : (int) Math.round(
                tDtos.stream().mapToInt(td -> ((Number) td.get("progress")).intValue()).average().orElse(0));

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", g.getId().toString());
        m.put("title", g.getTitle());
        m.put("pillar", g.getPillar());
        m.put("description", g.getDescription() != null ? g.getDescription() : "");
        m.put("ownerName", g.getOwnerName() != null ? g.getOwnerName() : "");
        m.put("startDate", g.getStartDate() != null ? g.getStartDate() : "");
        m.put("targetDate", g.getTargetDate() != null ? g.getTargetDate() : "");
        m.put("budget", g.getBudget() != null ? g.getBudget() : "");
        m.put("priority", g.getPriority());
        m.put("status", g.getStatus());
        m.put("overallProgress", avgProgress);
        m.put("targets", tDtos);
        return m;
    }

    private Map<String, Object> toTargetDto(StrategyGoalTarget t, Map<String, Double> liveMetrics) {
        String src = normalizeMetricSource(t.getMetricSource());
        double current = "MANUAL".equals(src) ? t.getCurrentValue() : liveMetrics.getOrDefault(src, t.getCurrentValue());
        double target = Math.max(1, t.getTargetValue());
        int pct = (int) Math.min(100, Math.round((current / target) * 100.0));

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", t.getId().toString());
        m.put("goalId", t.getGoalId().toString());
        m.put("metricName", t.getMetricName());
        m.put("targetValue", target);
        m.put("currentValue", current);
        m.put("unit", t.getUnit());
        m.put("metricSource", src);
        m.put("isAutoSynced", !"MANUAL".equals(src));
        m.put("progress", pct);
        m.put("deadline", t.getDeadline() != null ? t.getDeadline() : "");
        return m;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> toPlanDto(StrategyActionPlan p, Map<UUID, String> goalTitles) {
        List<Map<String, Object>> steps = List.of();
        if (p.getStepsJson() != null && !p.getStepsJson().isBlank()) {
            try {
                steps = objectMapper.readValue(p.getStepsJson(), List.class);
            } catch (Exception ignored) {}
        }

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", p.getId().toString());
        m.put("goalId", p.getGoalId() != null ? p.getGoalId().toString() : "");
        m.put("goalTitle", p.getGoalId() != null ? goalTitles.getOrDefault(p.getGoalId(), "") : "");
        m.put("title", p.getTitle());
        m.put("stream", p.getStream());
        m.put("priority", p.getPriority());
        m.put("leadOwner", p.getLeadOwner() != null ? p.getLeadOwner() : "");
        m.put("raciR", p.getRaciR() != null ? p.getRaciR() : "");
        m.put("raciA", p.getRaciA() != null ? p.getRaciA() : "");
        m.put("raciC", p.getRaciC() != null ? p.getRaciC() : "");
        m.put("raciI", p.getRaciI() != null ? p.getRaciI() : "");
        m.put("status", p.getStatus());
        m.put("startDate", p.getStartDate() != null ? p.getStartDate() : "");
        m.put("targetDate", p.getTargetDate() != null ? p.getTargetDate() : "");
        m.put("budget", p.getBudget() != null ? p.getBudget() : "");
        m.put("kpi", p.getKpi() != null ? p.getKpi() : "");
        m.put("linkedModule", p.getLinkedModule() != null ? p.getLinkedModule() : "");
        m.put("steps", steps);
        return m;
    }

    private static String normalizeMetricSource(String raw) {
        String s = raw != null ? raw.trim().toUpperCase(Locale.ROOT) : "MANUAL";
        return switch (s) {
            case "AUTO_CRM_TOTAL_LEADS", "AUTO_CRM_HOT_LEADS", "AUTO_CRM_WON_DEALS",
                 "AUTO_CRM_BUY_LEADS", "AUTO_CRM_RENT_LEADS",
                 "AUTO_SCRAPED_TOTAL", "AUTO_SCRAPED_BUY", "AUTO_SCRAPED_RENT",
                 "AUTO_BLOGS_PUBLISHED" -> s;
            default -> "MANUAL";
        };
    }

    private JsonNode buildFallbackAiJson(String wsName, String objective) {
        double targetNum = extractFirstTargetNumber(objective, 50);
        String shortTitle = summarizeTitle(objective, wsName);
        boolean isBuy = objective.toLowerCase(Locale.ROOT).contains("buy")
                || objective.toLowerCase(Locale.ROOT).contains("home")
                || objective.toLowerCase(Locale.ROOT).contains("sell");
        Map<String, Object> fallback = new LinkedHashMap<>();
        fallback.put("goal", Map.of(
                "title", shortTitle,
                "pillar", "Revenue & Sales",
                "description", objective,
                "ownerName", wsName + " Team",
                "priority", "HIGH",
                "targetDate", "2027-12-31",
                "budget", "$10,000"
        ));
        fallback.put("targets", List.of(
                Map.of("metricName", shortTitle + " (Closed Deals)", "targetValue", targetNum, "unit", "Deals", "metricSource", "AUTO_CRM_WON_DEALS", "deadline", "2027-12-31"),
                Map.of("metricName", "Qualified Buyer / Client Leads", "targetValue", Math.max(targetNum * 3, 50), "unit", "Leads", "metricSource", isBuy ? "AUTO_SCRAPED_BUY" : "AUTO_CRM_TOTAL_LEADS", "deadline", "2027-12-31"),
                Map.of("metricName", "Supporting SEO Articles Published", "targetValue", 12, "unit", "Blogs", "metricSource", "AUTO_BLOGS_PUBLISHED", "deadline", "2027-12-31")
        ));
        fallback.put("actionPlan", Map.of(
                "title", "Action Plan: " + clip(shortTitle, 180),
                "stream", "Outreach & Sales",
                "priority", "HIGH",
                "leadOwner", wsName + " Lead",
                "kpi", targetNum + " Deals Closed",
                "linkedModule", isBuy ? "marketing.scraper" : "marketing.leads",
                "steps", List.of(
                        Map.of("step", "Collect qualified leads weekly and tag priority buyers in Lead Management", "dueDate", "2027-01-31", "assignee", wsName + " Team"),
                        Map.of("step", "Run consistent follow-up campaigns via Email Sender & LinkedIn DM", "dueDate", "2027-03-31", "assignee", wsName + " Team"),
                        Map.of("step", "Publish weekly authority blogs with visuals in Blog Studio", "dueDate", "2027-06-30", "assignee", "Marketing")
                )
        ));
        return objectMapper.valueToTree(fallback);
    }

    private static String summarizeTitle(String objective, String wsName) {
        if (objective == null || objective.isBlank()) return wsName + " Growth Goal";
        String firstLine = objective.split("[\\r\\n]+")[0].trim();
        if (firstLine.length() <= 110) return firstLine;
        return firstLine.substring(0, 107).trim() + "...";
    }

    private static double extractFirstTargetNumber(String text, double def) {
        if (text == null) return def;
        Matcher m = NUMBER_RX.matcher(text);
        if (m.find()) {
            try {
                double val = Double.parseDouble(m.group(1));
                if (val >= 1 && val <= 100000) return val;
            } catch (Exception ignored) {}
        }
        return def;
    }

    private static String clip(String s, int max) {
        if (s == null) return "";
        String t = s.trim();
        return t.length() <= max ? t : t.substring(0, max);
    }

    private static String str(Object o) { return o == null ? "" : o.toString().trim(); }
    private static boolean hasText(Object o) { return o != null && !o.toString().isBlank(); }
    private static String nonBlankOr(String a, String fallback) { return (a != null && !a.isBlank()) ? a.trim() : fallback; }
    private static double num(Object o, double def) {
        if (o == null) return def;
        try { return Double.parseDouble(o.toString().replaceAll("[^0-9.-]", "")); }
        catch (Exception e) { return def; }
    }
}
