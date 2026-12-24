package com.example.agentic_ai_platform;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.example.agentic_ai_platform.marketing.entity.LeadScraperConfig;
import com.example.agentic_ai_platform.marketing.entity.MarketingLead;
import com.example.agentic_ai_platform.marketing.entity.MarketingLeadCategory;
import com.example.agentic_ai_platform.marketing.entity.MarketingLeadChannel;
import com.example.agentic_ai_platform.marketing.entity.ScrapedLead;
import com.example.agentic_ai_platform.marketing.repository.LeadScraperConfigRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingLeadCategoryRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingLeadChannelRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingLeadRepository;
import com.example.agentic_ai_platform.marketing.repository.ScrapedLeadRepository;
import com.example.agentic_ai_platform.marketing.service.TenantMailService;
import com.example.agentic_ai_platform.marketing.service.TorontoLeadScraperService;
import com.example.agentic_ai_platform.marketing.serviceimpl.GroqContentGenerator;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

class K12LeadScraperTests {

    @Test
    void k12ArVrTenantGetsO2iTechK12ConfigAndCrmMappingWithoutTouchingRemax() {
        ScrapedLeadRepository scrapedRepo = mock(ScrapedLeadRepository.class);
        LeadScraperConfigRepository configRepo = mock(LeadScraperConfigRepository.class);
        MarketingLeadRepository leadRepo = mock(MarketingLeadRepository.class);
        MarketingLeadCategoryRepository categoryRepo = mock(MarketingLeadCategoryRepository.class);
        MarketingLeadChannelRepository channelRepo = mock(MarketingLeadChannelRepository.class);
        TenantMailService mailService = mock(TenantMailService.class);
        GroqContentGenerator groq = mock(GroqContentGenerator.class);

        when(configRepo.findById(any())).thenReturn(Optional.empty());
        when(configRepo.save(any(LeadScraperConfig.class))).thenAnswer(inv -> inv.getArgument(0));
        when(categoryRepo.findAllByTenantIdOrderByCreatedAtAsc(any())).thenReturn(List.of());
        when(categoryRepo.save(any(MarketingLeadCategory.class))).thenAnswer(inv -> inv.getArgument(0));
        when(channelRepo.findAllByTenantIdOrderByCreatedAtAsc(any())).thenReturn(List.of());
        when(channelRepo.save(any(MarketingLeadChannel.class))).thenAnswer(inv -> inv.getArgument(0));
        when(leadRepo.save(any(MarketingLead.class))).thenAnswer(inv -> inv.getArgument(0));
        when(scrapedRepo.save(any(ScrapedLead.class))).thenAnswer(inv -> inv.getArgument(0));

        TorontoLeadScraperService svc = new TorontoLeadScraperService(
                scrapedRepo, configRepo, leadRepo, categoryRepo, channelRepo, mailService, groq, new ObjectMapper()
        );

        UUID k12Id = TorontoLeadScraperService.K12_AR_VR_TENANT_ID;
        UUID remaxId = UUID.fromString("22222222-2222-2222-2222-222222222201");

        assertTrue(TorontoLeadScraperService.isK12Tenant(k12Id));
        assertFalse(TorontoLeadScraperService.isK12Tenant(remaxId));

        LeadScraperConfig k12Cfg = svc.getOrCreateConfig(k12Id);
        assertEquals("Toronto, Canada", k12Cfg.getCity());
        assertEquals("AR_VR_LAB,STEM_ROBOTICS,VR_CURRICULUM,ATL_NEP_LAB", k12Cfg.getBhkTypes());

        LeadScraperConfig remaxCfg = svc.getOrCreateConfig(remaxId);
        assertEquals("Toronto, Canada", remaxCfg.getCity());
        assertEquals("1BHK,2BHK,3BHK", remaxCfg.getBhkTypes());

        ScrapedLead schoolLead = new ScrapedLead(UUID.randomUUID(), k12Id, "k12web:123", "LinkedIn", "CBSE School setting up AR/VR Lab");
        schoolLead.setAuthorName("Dr. Ananya Verma");
        schoolLead.setCity("Noida");
        schoolLead.setBhkType("AR_VR_LAB");
        schoolLead.setIntentType("SCHOOL");

        MarketingLead saved = svc.pushToCrm(schoolLead);
        assertEquals("K12 - AR/VR Classroom Lab", saved.getCategoryName());
        assertTrue(schoolLead.isSavedToCrm());
    }
}
