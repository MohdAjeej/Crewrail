package com.example.agentic_ai_platform;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.example.agentic_ai_platform.auth.repository.TenantRepository;
import com.example.agentic_ai_platform.auth.service.AuthService;
import com.example.agentic_ai_platform.marketing.entity.TenantMailSettings;
import com.example.agentic_ai_platform.marketing.repository.TenantMailSettingsRepository;
import com.example.agentic_ai_platform.marketing.service.TenantMailService;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.mail.javamail.JavaMailSender;

class TenantMailServiceTests {

    private TenantMailService buildService(TenantMailSettingsRepository settingsRepo, TenantRepository tenantRepo) {
        return new TenantMailService(
                settingsRepo,
                tenantRepo,
                mock(JavaMailSender.class),
                "smtp.o2i.example",
                "ab2@o2i.tech",
                "ab2@o2i.tech",
                "imap.o2i.example",
                993,
                "ab2@o2i.tech",
                "secret-pass",
                "INBOX",
                true,
                "https://ihp.ind.in/chatbot-api/monitoring",
                "token",
                "groq-key",
                "openai/gpt-oss-120b",
                "https://api.groq.com/openai/v1",
                "gemini-key",
                "serp-key",
                "us",
                "en",
                "http://86.48.20.60:9095"
        );
    }

    @Test
    void o2iWorkspacesInheritEnvImapAndMailDefaultsWhileOtherClientsStayIsolated() {
        TenantMailSettingsRepository settingsRepo = mock(TenantMailSettingsRepository.class);
        TenantRepository tenantRepo = mock(TenantRepository.class);
        UUID remaxId = UUID.fromString("22222222-2222-2222-2222-222222222201");

        when(settingsRepo.findById(AuthService.DEFAULT_MASTER_TENANT_ID)).thenReturn(Optional.empty());
        when(settingsRepo.findById(TenantMailService.DEFENSE_HEALTHCARE_TENANT_ID)).thenReturn(Optional.empty());
        when(settingsRepo.findById(TenantMailService.O2I_DRONE_TENANT_ID)).thenReturn(Optional.empty());
        when(settingsRepo.findById(remaxId)).thenReturn(Optional.empty());

        TenantMailService svc = buildService(settingsRepo, tenantRepo);

        TenantMailService.ResolvedImapContext masterImap = svc.resolveImapContext(AuthService.DEFAULT_MASTER_TENANT_ID);
        assertTrue(masterImap.enabled());
        assertEquals("ab2@o2i.tech", masterImap.username());

        TenantMailService.ResolvedImapContext dhImap = svc.resolveImapContext(TenantMailService.DEFENSE_HEALTHCARE_TENANT_ID);
        assertTrue(dhImap.enabled());

        TenantMailService.ResolvedImapContext droneImap = svc.resolveImapContext(TenantMailService.O2I_DRONE_TENANT_ID);
        assertTrue(droneImap.enabled());
        assertFalse(droneImap.dedicatedMailbox());
        assertEquals("ab2@o2i.tech", droneImap.username());

        Map<String, Object> droneDto = svc.getSettingsDto(TenantMailService.O2I_DRONE_TENANT_ID);
        assertEquals(Boolean.TRUE, droneDto.get("smtpConfigured"));
        assertEquals(Boolean.TRUE, droneDto.get("imapConfigured"));
        assertEquals("ab2@o2i.tech", droneDto.get("effectiveFromEmail"));

        TenantMailService.ResolvedImapContext remaxImap = svc.resolveImapContext(remaxId);
        assertFalse(remaxImap.enabled());

        Map<String, Object> remaxDto = svc.getSettingsDto(remaxId);
        assertEquals(Boolean.FALSE, remaxDto.get("imapConfigured"));
        assertEquals(Boolean.TRUE, remaxDto.get("imapEnabled"));

        TenantMailSettings customRemax = new TenantMailSettings(remaxId);
        customRemax.setImapHost("imap.gmail.com");
        customRemax.setImapUsername("remax@gmail.com");
        customRemax.setImapPassword("app-pass");
        customRemax.setImapEnabled(true);
        when(settingsRepo.findById(remaxId)).thenReturn(Optional.of(customRemax));

        TenantMailService.ResolvedImapContext customImap = svc.resolveImapContext(remaxId);
        assertTrue(customImap.enabled());
        assertTrue(customImap.dedicatedMailbox());
        assertEquals("remax@gmail.com", customImap.username());
    }
}
