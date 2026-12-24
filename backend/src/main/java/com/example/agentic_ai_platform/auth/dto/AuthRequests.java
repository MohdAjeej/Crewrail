package com.example.agentic_ai_platform.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public final class AuthRequests {
    private AuthRequests() {}

    public record Register(
            UUID tenantId,
            @Email @NotBlank @Size(max = 320) String email,
            @NotBlank @Size(min = 8, max = 72) String password,
            @NotBlank @Size(max = 160) String displayName
    ) {}

    public record Login(
            UUID tenantId,
            @Email @NotBlank @Size(max = 320) String email,
            @NotBlank String password
    ) {}

    public record SwitchTenant(@NotNull UUID tenantId) {}

    public record CreateOrganization(
            @NotBlank @Size(max = 160) String name,
            @Size(max = 80) String slug,
            @Size(max = 160) String brandSubtitle,
            @Size(max = 320) String initialUserEmail,
            @Size(max = 160) String initialUserDisplayName,
            String initialUserPassword,
            String initialUserRole
    ) {}

    public record UpdateOrganization(
            @Size(max = 160) String name,
            @Size(max = 80) String slug,
            @Size(max = 160) String brandSubtitle
    ) {}

    public record CreateClientAccount(
            UUID tenantId,
            String newWorkspaceName,
            String newWorkspaceSlug,
            @Email @NotBlank @Size(max = 320) String email,
            @NotBlank @Size(min = 8, max = 72) String password,
            @NotBlank @Size(max = 160) String displayName,
            String role
    ) {}

    public record UpdateClientUser(
            String displayName,
            String newPassword,
            Boolean enabled,
            String role
    ) {}
}
