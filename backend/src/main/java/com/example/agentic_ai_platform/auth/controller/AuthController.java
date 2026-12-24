package com.example.agentic_ai_platform.auth.controller;

import com.example.agentic_ai_platform.auth.dto.AuthRequests;
import com.example.agentic_ai_platform.auth.dto.AuthResponse;
import com.example.agentic_ai_platform.auth.dto.AuthUserResponse;
import com.example.agentic_ai_platform.auth.service.AuthService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthUserResponse> register(@Valid @RequestBody AuthRequests.Register request) {
        return authResponse(authService.register(request), HttpStatus.CREATED);
    }

    @PostMapping("/login")
    public ResponseEntity<AuthUserResponse> login(@Valid @RequestBody AuthRequests.Login request) {
        return authResponse(authService.login(request), HttpStatus.OK);
    }

    @PostMapping("/refresh")
    public ResponseEntity<AuthUserResponse> refresh(@RequestBody RefreshRequest request) {
        return authResponse(authService.refresh(request.refreshToken()), HttpStatus.OK);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@RequestBody(required = false) RefreshRequest request) {
        if (request != null && request.refreshToken() != null && !request.refreshToken().isBlank()) {
            authService.logout(request.refreshToken());
        }
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/switch-tenant")
    public ResponseEntity<AuthUserResponse> switchTenant(
            @Valid @RequestBody AuthRequests.SwitchTenant request,
            @RequestHeader(value = "X-Refresh-Token", required = false) String refreshToken,
            JwtAuthenticationToken auth) {
        requireSuperAdmin(auth);
        UUID userId = UUID.fromString(auth.getToken().getSubject());
        return authResponse(authService.switchTenant(userId, request.tenantId(), refreshToken), HttpStatus.OK);
    }

    @GetMapping("/admin/workspaces")
    public Map<String, Object> adminWorkspaces(JwtAuthenticationToken auth) {
        requireSuperAdmin(auth);
        return authService.listAdminWorkspacesAndUsers();
    }

    @GetMapping("/admin/organizations")
    public List<Map<String, Object>> listOrganizations(JwtAuthenticationToken auth) {
        requireSuperAdmin(auth);
        return authService.listAdminOrganizations();
    }

    @PostMapping("/admin/organizations")
    public ResponseEntity<Map<String, Object>> createOrganization(
            @Valid @RequestBody AuthRequests.CreateOrganization request,
            JwtAuthenticationToken auth) {
        requireSuperAdmin(auth);
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.createOrganization(request));
    }

    @PatchMapping("/admin/organizations/{tenantId}")
    public Map<String, Object> updateOrganization(
            @PathVariable UUID tenantId,
            @Valid @RequestBody AuthRequests.UpdateOrganization request,
            JwtAuthenticationToken auth) {
        requireSuperAdmin(auth);
        return authService.updateOrganization(tenantId, request);
    }

    @PostMapping("/admin/users")
    public ResponseEntity<Map<String, Object>> createClientUser(
            @Valid @RequestBody AuthRequests.CreateClientAccount request,
            JwtAuthenticationToken auth) {
        requireSuperAdmin(auth);
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.createClientAccount(request));
    }

    @PatchMapping("/admin/users/{userId}")
    public Map<String, Object> updateClientUser(
            @PathVariable UUID userId,
            @RequestBody AuthRequests.UpdateClientUser request,
            JwtAuthenticationToken auth) {
        requireSuperAdmin(auth);
        return authService.updateClientUser(userId, request);
    }

    private static void requireSuperAdmin(JwtAuthenticationToken auth) {
        List<String> roles = auth.getToken().getClaimAsStringList("roles");
        if (roles == null || roles.stream().noneMatch("SUPER_ADMIN"::equalsIgnoreCase)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Super Admin role required");
        }
    }

    private ResponseEntity<AuthUserResponse> authResponse(AuthResponse response, HttpStatus status) {
        return ResponseEntity.status(status).body(AuthUserResponse.from(response));
    }

    public record RefreshRequest(String refreshToken) {}
}
