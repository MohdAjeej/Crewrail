package com.example.agentic_ai_platform.marketing.repository;

import com.example.agentic_ai_platform.marketing.entity.LeadScraperConfig;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LeadScraperConfigRepository extends JpaRepository<LeadScraperConfig, UUID> {
    List<LeadScraperConfig> findByEnabledTrue();
}
