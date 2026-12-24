package com.example.agentic_ai_platform;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.example.agentic_ai_platform.auth.entity.Tenant;
import com.example.agentic_ai_platform.auth.repository.TenantRepository;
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
import com.example.agentic_ai_platform.strategy.service.StrategyWorkspaceService;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

class StrategyWorkspaceServiceTests {

    @Test
    void generateWithAiHandlesLongPromptsOversizedFieldsAndGroqFailureWithout500() {
        StrategyGoalRepository goalRepo = mock(StrategyGoalRepository.class);
        StrategyGoalTargetRepository targetRepo = mock(StrategyGoalTargetRepository.class);
        StrategyActionPlanRepository planRepo = mock(StrategyActionPlanRepository.class);
        MarketingLeadRepository crmRepo = mock(MarketingLeadRepository.class);
        ScrapedLeadRepository scrapedRepo = mock(ScrapedLeadRepository.class);
        MarketingBlogPostRepository blogRepo = mock(MarketingBlogPostRepository.class);
        TenantRepository tenantRepo = mock(TenantRepository.class);
        GroqContentGenerator groq = mock(GroqContentGenerator.class);

        UUID tenantId = UUID.fromString("22222222-2222-2222-2222-222222222201");
        Tenant tenant = mock(Tenant.class);
        when(tenant.getName()).thenReturn("Remax (Real Estate)");
        when(tenant.getSlug()).thenReturn("remax");
        when(tenant.getBrandSubtitle()).thenReturn("Real Estate Marketing");
        when(tenantRepo.findById(tenantId)).thenReturn(Optional.of(tenant));

        when(goalRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(targetRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(planRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(crmRepo.findAllByTenantIdOrderByUpdatedAtDesc(tenantId)).thenReturn(List.of());
        when(scrapedRepo.findAllByTenantIdOrderByCreatedAtDesc(tenantId)).thenReturn(List.of());
        when(blogRepo.findAllByTenantIdOrderByCreatedAtDesc(tenantId)).thenReturn(List.of());

        when(groq.generateStructuredJson(anyString(), anyString()))
                .thenThrow(new RuntimeException("Simulated Groq failure"));

        StrategyWorkspaceService service = new StrategyWorkspaceService(
                goalRepo, targetRepo, planRepo, crmRepo, scrapedRepo, blogRepo, tenantRepo, groq, new ObjectMapper());

        String longObjective = "52 homes in Brampton: sales action plan Good house · Value for money · Good support · 52-week campaign · Prepared December 19, 2026 Goal and assumptions Sell all 52 homes " + "x".repeat(400);
        Map<String, Object> result = service.generateWithAi(tenantId, longObjective);

        assertNotNull(result);
        assertEquals("Remax (Real Estate)", result.get("workspaceName"));
        assertFalse(((Map<?, ?>) result.get("liveMetrics")).isEmpty());
    }
}
