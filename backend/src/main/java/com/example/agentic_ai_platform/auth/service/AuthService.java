package com.example.agentic_ai_platform.auth.service;

import com.example.agentic_ai_platform.auth.dto.AuthRequests;
import com.example.agentic_ai_platform.auth.dto.AuthResponse;
import com.example.agentic_ai_platform.auth.entity.PlatformUser;
import com.example.agentic_ai_platform.auth.entity.RefreshSession;
import com.example.agentic_ai_platform.auth.entity.Tenant;
import com.example.agentic_ai_platform.auth.repository.PlatformUserRepository;
import com.example.agentic_ai_platform.auth.repository.RefreshSessionRepository;
import com.example.agentic_ai_platform.auth.repository.TenantRepository;
import com.example.agentic_ai_platform.security.jwt.JwtService;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {
    public static final UUID DEFAULT_MASTER_TENANT_ID = UUID.fromString("11111111-1111-1111-1111-111111111111");

    private final PlatformUserRepository users;
    private final TenantRepository tenants;
    private final RefreshSessionRepository refreshSessions;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final boolean registrationEnabled;
    private final long refreshTokenDays;
    private final SecureRandom secureRandom = new SecureRandom();

    public AuthService(PlatformUserRepository users, TenantRepository tenants,
            RefreshSessionRepository refreshSessions, PasswordEncoder passwordEncoder, JwtService jwtService,
            @Value("${app.auth.registration-enabled}") boolean registrationEnabled,
            @Value("${app.auth.refresh-token-days}") long refreshTokenDays) {
        this.users = users;
        this.tenants = tenants;
        this.refreshSessions = refreshSessions;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.registrationEnabled = registrationEnabled;
        this.refreshTokenDays = refreshTokenDays;
    }

    @Transactional
    public AuthResponse register(AuthRequests.Register request) {
        if (!registrationEnabled) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Public self-registration is disabled. Please ask your O2i Master administrator to create your organization and login."
            );
        }
        String email = normalizeEmail(request.email());
        UUID targetTenant = request.tenantId() != null ? request.tenantId() : DEFAULT_MASTER_TENANT_ID;
        if (!tenants.existsById(targetTenant)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tenant not found");
        }
        if (users.existsByTenantIdAndEmail(targetTenant, email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email is already registered for this workspace");
        }
        PlatformUser user = users.save(new PlatformUser(
                UUID.randomUUID(),
                targetTenant,
                email,
                request.displayName().trim(),
                passwordEncoder.encode(request.password()),
                "MARKETING_CLIENT"
        ));
        return issueTokens(user);
    }

    @Transactional
    public AuthResponse login(AuthRequests.Login request) {
        String email = normalizeEmail(request.email());
        PlatformUser user = null;

        if (request.tenantId() != null) {
            user = users.findByTenantIdAndEmail(request.tenantId(), email)
                    .filter(PlatformUser::isEnabled)
                    .filter(c -> passwordEncoder.matches(request.password(), c.getPasswordHash()))
                    .orElse(null);
        }
        if (user == null) {
            user = users.findAllByEmailIgnoreCase(email).stream()
                    .filter(PlatformUser::isEnabled)
                    .filter(c -> passwordEncoder.matches(request.password(), c.getPasswordHash()))
                    .findFirst()
                    .orElse(null);
        }
        if (user == null) {
            throw invalidCredentials();
        }
        return issueTokens(user);
    }

    @Transactional
    public AuthResponse refresh(String rawRefreshToken) {
        RefreshSession session = refreshSessions.findForUpdateByTokenHash(hash(rawRefreshToken))
                .orElseThrow(this::invalidCredentials);
        Instant now = Instant.now();
        if (!session.isValidAt(now)) {
            throw invalidCredentials();
        }
        PlatformUser user = users.findById(session.getUserId())
                .filter(PlatformUser::isEnabled)
                .orElseThrow(this::invalidCredentials);
        String nextRefreshToken = newRefreshToken();
        session.rotate(hash(nextRefreshToken), now.plus(refreshTokenDays, ChronoUnit.DAYS));
        Tenant homeTenant = tenants.findById(user.getTenantId()).orElse(null);
        return issueAccessToken(user, homeTenant, user.getTenantId(), nextRefreshToken, now);
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        refreshSessions.findForUpdateByTokenHash(hash(rawRefreshToken))
                .ifPresent(session -> session.revoke(Instant.now()));
    }

    @Transactional(readOnly = true)
    public AuthResponse switchTenant(UUID userId, UUID targetTenantId, String refreshToken) {
        PlatformUser user = users.findById(userId)
                .filter(PlatformUser::isEnabled)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
        if (!"SUPER_ADMIN".equalsIgnoreCase(user.getRole())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only Super Admin can switch client workspaces");
        }
        Tenant target = tenants.findById(targetTenantId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Target workspace not found"));
        return issueAccessToken(user, target, user.getTenantId(), refreshToken != null ? refreshToken : "", Instant.now());
    }

    @Transactional(readOnly = true)
    public Map<String, Object> listAdminWorkspacesAndUsers() {
        List<Tenant> allTenants = tenants.findAllByOrderByNameAsc();
        List<PlatformUser> allUsers = users.findAllByOrderByEmailAsc();
        Map<UUID, Tenant> tenantById = new LinkedHashMap<>();
        allTenants.forEach(t -> tenantById.put(t.getId(), t));

        Map<UUID, Long> userCountByTenant = new LinkedHashMap<>();
        for (PlatformUser u : allUsers) {
            userCountByTenant.merge(u.getTenantId(), 1L, Long::sum);
        }

        List<Map<String, Object>> workspaces = allTenants.stream()
                .map(t -> toOrgDto(t, userCountByTenant.getOrDefault(t.getId(), 0L)))
                .toList();

        List<Map<String, Object>> userRows = allUsers.stream().map(u -> {
            Tenant t = tenantById.get(u.getTenantId());
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", u.getId().toString());
            m.put("tenantId", u.getTenantId().toString());
            m.put("tenantName", t != null ? t.getName() : "");
            m.put("tenantSlug", t != null && t.getSlug() != null ? t.getSlug() : "");
            m.put("email", u.getEmail());
            m.put("displayName", u.getDisplayName());
            m.put("role", u.getRole());
            m.put("enabled", u.isEnabled());
            return m;
        }).toList();

        return Map.of("workspaces", workspaces, "organizations", workspaces, "users", userRows);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listAdminOrganizations() {
        List<Tenant> allTenants = tenants.findAllByOrderByNameAsc();
        Map<UUID, Long> userCountByTenant = new LinkedHashMap<>();
        for (PlatformUser u : users.findAllByOrderByEmailAsc()) {
            userCountByTenant.merge(u.getTenantId(), 1L, Long::sum);
        }
        return allTenants.stream()
                .map(t -> toOrgDto(t, userCountByTenant.getOrDefault(t.getId(), 0L)))
                .toList();
    }

    @Transactional
    public Map<String, Object> createOrganization(AuthRequests.CreateOrganization req) {
        String name = req.name().trim();
        if (name.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Organization name is required");
        }
        String slug = buildUniqueSlug(
                req.slug() != null && !req.slug().isBlank() ? req.slug() : name,
                null
        );
        String subtitle = (req.brandSubtitle() != null && !req.brandSubtitle().isBlank())
                ? req.brandSubtitle().trim()
                : "Marketing Client Workspace";

        Tenant created = tenants.save(new Tenant(UUID.randomUUID(), name, slug, subtitle));

        Map<String, Object> initialUserDto = null;
        if (req.initialUserEmail() != null && !req.initialUserEmail().isBlank()) {
            String trimmedEmail = req.initialUserEmail().trim();
            if (!trimmedEmail.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Initial user email must be a valid email address");
            }
            String initialPass = req.initialUserPassword() != null ? req.initialUserPassword() : "";
            if (initialPass.length() < 8 || initialPass.length() > 72) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Initial user password must be 8-72 characters");
            }
            String initialName = (req.initialUserDisplayName() != null && !req.initialUserDisplayName().isBlank())
                    ? req.initialUserDisplayName().trim()
                    : name;
            initialUserDto = createClientAccount(new AuthRequests.CreateClientAccount(
                    created.getId(),
                    null,
                    null,
                    req.initialUserEmail(),
                    initialPass,
                    initialName,
                    req.initialUserRole()
            ));
        }

        Map<String, Object> out = new LinkedHashMap<>(toOrgDto(created, initialUserDto != null ? 1L : 0L));
        if (initialUserDto != null) {
            out.put("initialUser", initialUserDto);
        }
        return out;
    }

    @Transactional
    public Map<String, Object> updateOrganization(UUID tenantId, AuthRequests.UpdateOrganization req) {
        Tenant t = tenants.findById(tenantId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Organization not found"));
        if (req.name() != null && !req.name().isBlank()) {
            t.setName(req.name().trim());
        }
        if (req.slug() != null && !req.slug().isBlank()) {
            t.setSlug(buildUniqueSlug(req.slug(), tenantId));
        }
        if (req.brandSubtitle() != null) {
            t.setBrandSubtitle(req.brandSubtitle().trim());
        }
        Tenant saved = tenants.save(t);
        long count = users.findAllByOrderByEmailAsc().stream()
                .filter(u -> tenantId.equals(u.getTenantId()))
                .count();
        return toOrgDto(saved, count);
    }

    private Map<String, Object> toOrgDto(Tenant t, long userCount) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", t.getId().toString());
        m.put("name", t.getName());
        m.put("slug", t.getSlug() != null ? t.getSlug() : "");
        m.put("brandSubtitle", t.getBrandSubtitle() != null ? t.getBrandSubtitle() : "");
        m.put("isMaster", DEFAULT_MASTER_TENANT_ID.equals(t.getId()));
        m.put("userCount", userCount);
        return m;
    }

    private String buildUniqueSlug(String raw, UUID ignoreTenantId) {
        String base = raw.trim()
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        if (base.isBlank()) base = "org";
        if (base.length() > 70) base = base.substring(0, 70);

        String candidate = base;
        int suffix = 2;
        while (true) {
            var existing = tenants.findBySlugIgnoreCase(candidate);
            if (existing.isEmpty() || (ignoreTenantId != null && ignoreTenantId.equals(existing.get().getId()))) {
                return candidate;
            }
            candidate = base + "-" + suffix++;
        }
    }

    @Transactional
    public Map<String, Object> createClientAccount(AuthRequests.CreateClientAccount req) {
        UUID targetTenantId = req.tenantId();
        if (targetTenantId == null) {
            if (req.newWorkspaceName() == null || req.newWorkspaceName().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose an organization or enter a new organization name");
            }
            String slug = buildUniqueSlug(
                    req.newWorkspaceSlug() != null && !req.newWorkspaceSlug().isBlank()
                            ? req.newWorkspaceSlug()
                            : req.newWorkspaceName(),
                    null
            );
            Tenant created = tenants.save(new Tenant(
                    UUID.randomUUID(),
                    req.newWorkspaceName().trim(),
                    slug,
                    "Marketing Client Workspace"
            ));
            targetTenantId = created.getId();
        } else if (!tenants.existsById(targetTenantId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Workspace not found");
        }

        String email = normalizeEmail(req.email());
        if (!users.findAllByEmailIgnoreCase(email).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A login with this email already exists");
        }

        String safeRole = "SUPER_ADMIN".equalsIgnoreCase(req.role()) ? "SUPER_ADMIN" : "MARKETING_CLIENT";
        PlatformUser saved = users.save(new PlatformUser(
                UUID.randomUUID(),
                targetTenantId,
                email,
                req.displayName().trim(),
                passwordEncoder.encode(req.password()),
                safeRole
        ));
        Tenant t = tenants.findById(targetTenantId).orElse(null);
        return Map.of(
                "id", saved.getId().toString(),
                "tenantId", saved.getTenantId().toString(),
                "tenantName", t != null ? t.getName() : "",
                "email", saved.getEmail(),
                "displayName", saved.getDisplayName(),
                "role", saved.getRole(),
                "enabled", saved.isEnabled()
        );
    }

    @Transactional
    public Map<String, Object> updateClientUser(UUID userId, AuthRequests.UpdateClientUser req) {
        PlatformUser u = users.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if (req.displayName() != null && !req.displayName().isBlank()) {
            u.setDisplayName(req.displayName().trim());
        }
        if (req.newPassword() != null && !req.newPassword().isBlank()) {
            if (req.newPassword().length() < 8 || req.newPassword().length() > 72) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password must be 8-72 characters");
            }
            u.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        }
        if (req.enabled() != null) {
            u.setEnabled(req.enabled());
        }
        if (req.role() != null && !req.role().isBlank()) {
            u.setRole("SUPER_ADMIN".equalsIgnoreCase(req.role()) ? "SUPER_ADMIN" : "MARKETING_CLIENT");
        }
        PlatformUser saved = users.save(u);
        return Map.of(
                "id", saved.getId().toString(),
                "email", saved.getEmail(),
                "displayName", saved.getDisplayName(),
                "role", saved.getRole(),
                "enabled", saved.isEnabled()
        );
    }

    private AuthResponse issueTokens(PlatformUser user) {
        Instant now = Instant.now();
        String refreshToken = newRefreshToken();
        refreshSessions.save(new RefreshSession(UUID.randomUUID(), user.getId(), hash(refreshToken),
                now.plus(refreshTokenDays, ChronoUnit.DAYS)));
        Tenant homeTenant = tenants.findById(user.getTenantId()).orElse(null);
        return issueAccessToken(user, homeTenant, user.getTenantId(), refreshToken, now);
    }

    private AuthResponse issueAccessToken(
            PlatformUser user,
            Tenant activeTenant,
            UUID homeTenantId,
            String refreshToken,
            Instant now) {
        JwtService.IssuedAccessToken accessToken = jwtService.issueAccessToken(user, activeTenant, homeTenantId, now);
        return new AuthResponse(
                accessToken.value(),
                "Bearer",
                accessToken.expiresAt(),
                refreshToken,
                user.getId(),
                activeTenant != null ? activeTenant.getId() : user.getTenantId(),
                homeTenantId != null ? homeTenantId : user.getTenantId(),
                activeTenant != null ? activeTenant.getName() : "Workspace",
                activeTenant != null && activeTenant.getSlug() != null ? activeTenant.getSlug() : "",
                user.getEmail(),
                user.getDisplayName(),
                user.getRole()
        );
    }

    private String newRefreshToken() {
        byte[] bytes = new byte[48];
        secureRandom.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String hash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is unavailable", exception);
        }
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private ResponseStatusException invalidCredentials() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials or refresh token");
    }
}
