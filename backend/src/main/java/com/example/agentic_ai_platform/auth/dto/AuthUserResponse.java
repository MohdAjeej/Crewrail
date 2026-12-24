package com.example.agentic_ai_platform.auth.dto;

import java.time.Instant;
import java.util.UUID;

public record AuthUserResponse(
        UUID userId,
        UUID tenantId,
        UUID homeTenantId,
        String tenantName,
        String tenantSlug,
        String email,
        String displayName,
        String role,
        String accessToken,
        String tokenType,
        Instant accessTokenExpiresAt,
        String refreshToken
) {
    public static AuthUserResponse from(AuthResponse response) {
        return new AuthUserResponse(
                response.userId(),
                response.tenantId(),
                response.homeTenantId(),
                response.tenantName(),
                response.tenantSlug(),
                response.email(),
                response.displayName(),
                response.role(),
                response.accessToken(),
                response.tokenType(),
                response.accessTokenExpiresAt(),
                response.refreshToken()
        );
    }
}
