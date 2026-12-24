package com.example.agentic_ai_platform;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.example.agentic_ai_platform.auth.dto.AuthRequests;
import com.example.agentic_ai_platform.auth.entity.PlatformUser;
import com.example.agentic_ai_platform.auth.entity.Tenant;
import com.example.agentic_ai_platform.auth.repository.PlatformUserRepository;
import com.example.agentic_ai_platform.auth.repository.RefreshSessionRepository;
import com.example.agentic_ai_platform.auth.repository.TenantRepository;
import com.example.agentic_ai_platform.auth.service.AuthService;
import com.example.agentic_ai_platform.security.jwt.JwtService;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

class AuthAdminOrganizationTests {

    @Test
    void publicRegisterIsBlockedAndMasterCanCreateUpdateOrganizationsAndUsers() {
        PlatformUserRepository users = mock(PlatformUserRepository.class);
        TenantRepository tenants = mock(TenantRepository.class);
        RefreshSessionRepository sessions = mock(RefreshSessionRepository.class);
        JwtService jwt = mock(JwtService.class);

        AuthService service = new AuthService(
                users,
                tenants,
                sessions,
                new BCryptPasswordEncoder(),
                jwt,
                false,
                30
        );

        ResponseStatusException regEx = assertThrows(ResponseStatusException.class, () ->
                service.register(new AuthRequests.Register(null, "test@example.com", "Password@2026!", "Test User"))
        );
        assertEquals(HttpStatus.FORBIDDEN, regEx.getStatusCode());

        when(tenants.findBySlugIgnoreCase("acme-ai")).thenReturn(Optional.empty());
        when(tenants.save(any(Tenant.class))).thenAnswer(inv -> inv.getArgument(0));
        when(tenants.existsById(any(UUID.class))).thenReturn(true);
        when(tenants.findById(any(UUID.class))).thenAnswer(inv ->
                Optional.of(new Tenant(inv.getArgument(0), "Acme AI", "acme-ai", "Enterprise Automation"))
        );
        when(users.findAllByEmailIgnoreCase("owner@acme.ai")).thenReturn(List.of());
        when(users.save(any(PlatformUser.class))).thenAnswer(inv -> inv.getArgument(0));

        Map<String, Object> created = service.createOrganization(new AuthRequests.CreateOrganization(
                "Acme AI",
                "",
                "Enterprise Automation",
                "owner@acme.ai",
                "Acme Owner",
                "Acme@2026!",
                "MARKETING_CLIENT"
        ));

        assertEquals("Acme AI", created.get("name"));
        assertEquals("acme-ai", created.get("slug"));
        assertEquals(1L, created.get("userCount"));
        assertNotNull(created.get("initialUser"));
    }
}
