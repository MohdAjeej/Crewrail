package com.example.agentic_ai_platform.auth.repository;

import com.example.agentic_ai_platform.auth.entity.Tenant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TenantRepository extends JpaRepository<Tenant, UUID> {
    Optional<Tenant> findBySlugIgnoreCase(String slug);
    List<Tenant> findAllByOrderByNameAsc();
}
