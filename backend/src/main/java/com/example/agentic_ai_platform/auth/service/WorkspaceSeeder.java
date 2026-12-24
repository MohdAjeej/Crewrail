package com.example.agentic_ai_platform.auth.service;

import com.example.agentic_ai_platform.auth.entity.PlatformUser;
import com.example.agentic_ai_platform.auth.repository.PlatformUserRepository;
import com.example.agentic_ai_platform.auth.repository.TenantRepository;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Ensures the Super Admin + 6 Marketing Client starter accounts exist once after Flyway V18/V25.
 * Never overwrites existing passwords so resets from Super Admin UI stay persistent.
 */
@Component
public class WorkspaceSeeder implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(WorkspaceSeeder.class);

    private record SeedUser(UUID tenantId, String cleanTenantName, String email, String displayName, String starterPassword, String role) {}

    private static final List<SeedUser> STARTER_ACCOUNTS = List.of(
            new SeedUser(UUID.fromString("11111111-1111-1111-1111-111111111111"), "O2i Master", "admin@o2i.tech", "O2i Super Admin", "Admin@2026!", "SUPER_ADMIN"),
            new SeedUser(UUID.fromString("22222222-2222-2222-2222-222222222201"), "Remax (Real Estate)", "remax@o2i.tech", "Remax (Real Estate)", "Remax@2026!", "MARKETING_CLIENT"),
            new SeedUser(UUID.fromString("22222222-2222-2222-2222-222222222202"), "Gold Jewellery", "gold@o2i.tech", "Gold Jewellery", "Gold@2026!", "MARKETING_CLIENT"),
            new SeedUser(UUID.fromString("22222222-2222-2222-2222-222222222203"), "O2i - K12 AR VR", "k12arvr@o2i.tech", "O2i - K12 AR VR", "K12ArVr@2026!", "MARKETING_CLIENT"),
            new SeedUser(UUID.fromString("22222222-2222-2222-2222-222222222204"), "Spreading Smiles", "spreadingsmiles@o2i.tech", "Spreading Smiles", "Smiles@2026!", "MARKETING_CLIENT"),
            new SeedUser(UUID.fromString("22222222-2222-2222-2222-222222222205"), "O2i - Defense - Health Care", "defensehealth@o2i.tech", "O2i - Defense - Health Care", "Defense@2026!", "MARKETING_CLIENT"),
            new SeedUser(UUID.fromString("22222222-2222-2222-2222-222222222206"), "O2i-Drone", "drone@o2i.tech", "O2i-Drone", "Drone@2026!", "MARKETING_CLIENT")
    );

    private final TenantRepository tenants;
    private final PlatformUserRepository users;
    private final PasswordEncoder passwordEncoder;

    public WorkspaceSeeder(TenantRepository tenants, PlatformUserRepository users, PasswordEncoder passwordEncoder) {
        this.tenants = tenants;
        this.users = users;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        for (SeedUser s : STARTER_ACCOUNTS) {
            var tenantOpt = tenants.findById(s.tenantId());
            if (tenantOpt.isEmpty()) continue;
            var t = tenantOpt.get();
            if (!s.cleanTenantName().equals(t.getName())) {
                t.setName(s.cleanTenantName());
                tenants.save(t);
            }
            if (!users.existsByTenantIdAndEmail(s.tenantId(), s.email())) {
                users.save(new PlatformUser(
                        UUID.randomUUID(),
                        s.tenantId(),
                        s.email(),
                        s.displayName(),
                        passwordEncoder.encode(s.starterPassword()),
                        s.role()
                ));
                log.info("Seeded starter {} workspace account: {}", s.role(), s.email());
            }
        }
    }
}
