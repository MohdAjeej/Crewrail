package com.example.agentic_ai_platform.marketing.repository;

import com.example.agentic_ai_platform.marketing.entity.TenantMailSettings;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TenantMailSettingsRepository extends JpaRepository<TenantMailSettings, UUID> {
}
