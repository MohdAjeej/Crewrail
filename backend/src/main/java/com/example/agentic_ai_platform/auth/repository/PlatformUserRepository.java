package com.example.agentic_ai_platform.auth.repository;

import com.example.agentic_ai_platform.auth.entity.PlatformUser;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlatformUserRepository extends JpaRepository<PlatformUser, UUID> {
    Optional<PlatformUser> findByTenantIdAndEmail(UUID tenantId, String email);
    List<PlatformUser> findAllByEmailIgnoreCase(String email);
    List<PlatformUser> findAllByOrderByEmailAsc();
    boolean existsByTenantIdAndEmail(UUID tenantId, String email);
}
