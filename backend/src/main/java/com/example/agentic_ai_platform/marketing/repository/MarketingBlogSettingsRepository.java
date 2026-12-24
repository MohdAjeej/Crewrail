package com.example.agentic_ai_platform.marketing.repository;

import com.example.agentic_ai_platform.marketing.entity.MarketingBlogSettings;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MarketingBlogSettingsRepository extends JpaRepository<MarketingBlogSettings, UUID> {
    List<MarketingBlogSettings> findByAutoPilotEnabledTrue();
}
