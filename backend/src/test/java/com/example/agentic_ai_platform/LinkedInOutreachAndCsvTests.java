package com.example.agentic_ai_platform;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.example.agentic_ai_platform.marketing.controller.MarketingLeadController;
import com.example.agentic_ai_platform.marketing.entity.MarketingLead;
import com.example.agentic_ai_platform.marketing.entity.MarketingLeadCategory;
import com.example.agentic_ai_platform.marketing.entity.MarketingLeadChannel;
import com.example.agentic_ai_platform.marketing.entity.MarketingLeadInteraction;
import com.example.agentic_ai_platform.marketing.entity.MarketingLinkedInAccount;
import com.example.agentic_ai_platform.marketing.entity.MarketingLinkedInCampaign;
import com.example.agentic_ai_platform.marketing.entity.MarketingLinkedInMessage;
import com.example.agentic_ai_platform.marketing.repository.MarketingLeadCategoryRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingLeadChannelRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingLeadInteractionRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingLeadRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingLinkedInAccountRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingLinkedInCampaignRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingLinkedInMessageRepository;
import com.example.agentic_ai_platform.marketing.service.LinkedInOutreachService;
import com.example.agentic_ai_platform.marketing.serviceimpl.GroqContentGenerator;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import tools.jackson.databind.ObjectMapper;

class LinkedInOutreachAndCsvTests {

    @Test
    void importsCsvWithTrailingCommasAndCreatesLinkedInCampaignAndSyncsReply() {
        UUID tenant = UUID.randomUUID();
        Jwt jwt = Jwt.withTokenValue("tok")
                .header("alg", "none")
                .claim("tenant_id", tenant.toString())
                .claim("email", "hemant@o2i.tech")
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(3600))
                .build();
        JwtAuthenticationToken auth = new JwtAuthenticationToken(jwt);

        MarketingLeadRepository leadRepo = Mockito.mock(MarketingLeadRepository.class);
        MarketingLeadCategoryRepository catRepo = Mockito.mock(MarketingLeadCategoryRepository.class);
        MarketingLeadChannelRepository chanRepo = Mockito.mock(MarketingLeadChannelRepository.class);
        MarketingLeadInteractionRepository intRepo = Mockito.mock(MarketingLeadInteractionRepository.class);

        when(catRepo.findAllByTenantIdOrderByCreatedAtAsc(tenant))
                .thenReturn(List.of(new MarketingLeadCategory(UUID.randomUUID(), tenant, "Drones", "#0D9488", "")));
        when(chanRepo.findAllByTenantIdOrderByCreatedAtAsc(tenant))
                .thenReturn(List.of(new MarketingLeadChannel(UUID.randomUUID(), tenant, "Online Marketing", "#059669", "")));
        when(leadRepo.save(any(MarketingLead.class))).thenAnswer(inv -> inv.getArgument(0));

        MarketingLeadController leadController = new MarketingLeadController(leadRepo, catRepo, chanRepo, intRepo);

        String csv = "\uFEFF\nName,Company,Designation,LinkedIn URL,Interest,Status,\n"
                + "Dr. Rajesh Sharma,Apollo Care,Director,https://www.linkedin.com/in/rajesh-sharma,Mobile ICU Van,WARM,\n";
        MockMultipartFile file = new MockMultipartFile("file", "leads.csv", "text/csv", csv.getBytes(StandardCharsets.UTF_8));

        Map<String, Object> imported = leadController.importLeadsCsv(file, null, null, null, null, null, auth);
        assertEquals(1, imported.get("importedCount"));

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> importedLeads = (List<Map<String, Object>>) imported.get("leads");
        assertEquals(1, importedLeads.size());
        assertEquals("https://www.linkedin.com/in/rajesh-sharma", importedLeads.get(0).get("linkedinUrl"));
        assertEquals("Mobile ICU Van", importedLeads.get(0).get("interest"));

        // Now test LinkedInOutreachService createCampaign -> markMessageSent -> recordReply
        MarketingLinkedInAccountRepository accRepo = Mockito.mock(MarketingLinkedInAccountRepository.class);
        MarketingLinkedInCampaignRepository campRepo = Mockito.mock(MarketingLinkedInCampaignRepository.class);
        MarketingLinkedInMessageRepository msgRepo = Mockito.mock(MarketingLinkedInMessageRepository.class);
        GroqContentGenerator groq = Mockito.mock(GroqContentGenerator.class);

        MarketingLinkedInAccount acc = new MarketingLinkedInAccount(UUID.randomUUID(), tenant, "Primary Sales LinkedIn");
        when(accRepo.findAllByTenantIdOrderByCreatedAtAsc(tenant)).thenReturn(List.of(acc));
        when(accRepo.save(any(MarketingLinkedInAccount.class))).thenAnswer(inv -> inv.getArgument(0));
        when(accRepo.findByIdAndTenantId(acc.getId(), tenant)).thenReturn(Optional.of(acc));

        UUID leadId = UUID.fromString((String) importedLeads.get(0).get("id"));
        MarketingLead leadEntity = new MarketingLead(leadId, tenant, "Dr. Rajesh Sharma");
        leadEntity.setCompany("Apollo Care");
        leadEntity.setDesignation("Director");
        leadEntity.setInterest("Mobile ICU Van");
        leadEntity.setLinkedinUrl("https://www.linkedin.com/in/rajesh-sharma");

        when(leadRepo.findAllByTenantIdOrderByUpdatedAtDesc(tenant)).thenReturn(List.of(leadEntity));
        when(leadRepo.findByIdAndTenantId(leadId, tenant)).thenReturn(Optional.of(leadEntity));
        when(intRepo.save(any(MarketingLeadInteraction.class))).thenAnswer(inv -> inv.getArgument(0));
        when(campRepo.save(any(MarketingLinkedInCampaign.class))).thenAnswer(inv -> inv.getArgument(0));
        when(msgRepo.save(any(MarketingLinkedInMessage.class))).thenAnswer(inv -> inv.getArgument(0));

        LinkedInOutreachService liService = new LinkedInOutreachService(
                accRepo, campRepo, msgRepo, leadRepo, catRepo, intRepo, groq, new ObjectMapper(), "", "", ""
        );

        Map<String, Object> created = liService.createCampaign(
                tenant, "Apollo LinkedIn Batch", null, List.of(leadId.toString()),
                null, "ASSISTED", "ALL", "Turnkey Mobile ICU Systems", "Open to a quick call?", false
        );

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> msgs = (List<Map<String, Object>>) created.get("messages");
        assertEquals(1, msgs.size());
        assertFalse(((String) msgs.get(0).get("dmMessage")).isBlank());

        UUID msgId = UUID.fromString((String) msgs.get(0).get("id"));
        MarketingLinkedInCampaign savedCamp = new MarketingLinkedInCampaign(
                UUID.fromString((String) msgs.get(0).get("campaignId")), tenant, "Apollo LinkedIn Batch"
        );
        savedCamp.setTotalItems(1);
        savedCamp.setAccountId(acc.getId());
        MarketingLinkedInMessage savedMsg = new MarketingLinkedInMessage(msgId, tenant, savedCamp.getId(), leadId, "Dr. Rajesh Sharma");
        savedMsg.setDmMessage((String) msgs.get(0).get("dmMessage"));

        when(msgRepo.findByIdAndTenantId(msgId, tenant)).thenReturn(Optional.of(savedMsg));
        when(campRepo.findByIdAndTenantId(savedCamp.getId(), tenant)).thenReturn(Optional.of(savedCamp));
        when(campRepo.findAllByTenantIdOrderByUpdatedAtDesc(tenant)).thenReturn(List.of(savedCamp));
        when(msgRepo.findAllByTenantIdAndCampaignIdOrderByCreatedAtAsc(tenant, savedCamp.getId())).thenReturn(List.of(savedMsg));
        when(msgRepo.findAllByTenantIdOrderByUpdatedAtDesc(tenant)).thenReturn(List.of(savedMsg));

        Map<String, Object> autoStarted = liService.startAutoCampaign(tenant, savedCamp.getId());
        assertEquals(1L, autoStarted.get("queuedCount"));
        assertEquals("AUTO_RUNNING", savedCamp.getStatus());

        Map<String, Object> nextJob = liService.getNextExtensionJob(tenant, savedCamp.getId().toString());
        assertEquals(true, nextJob.get("hasJob"));
        assertEquals(msgId.toString(), nextJob.get("messageId"));

        savedMsg.setLinkedinUrl("https://www.linkedin.com/in/rajesh-sharma");
        Map<String, Object> sentDto = liService.recordExtensionResult(
                tenant, msgId, true, "DM_1", "", "", "hemant@o2i.tech"
        );
        assertEquals("SENT", sentDto.get("status"));
        assertEquals("COMPLETED", savedCamp.getStatus());
        assertEquals(1, acc.getSentToday());

        Map<String, Object> syncOut = liService.syncRepliesFromExtension(
                tenant,
                List.of(Map.of(
                        "senderName", "Dr. Rajesh Sharma",
                        "profileUrl", "https://www.linkedin.com/in/rajesh-sharma",
                        "text", "Yes interested! Let's schedule a demo call tomorrow."
                )),
                "LinkedIn Extension Sync"
        );
        assertEquals(1, syncOut.get("syncedCount"));
        assertEquals("REPLIED", savedMsg.getStatus());
        assertEquals("MEETING_REQUESTED", savedMsg.getReplySentiment());
        assertEquals("HOT", leadEntity.getStatus());
        assertNotNull(savedMsg.getRepliedAt());
    }
}
