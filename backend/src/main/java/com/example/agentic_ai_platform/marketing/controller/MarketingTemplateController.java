package com.example.agentic_ai_platform.marketing.controller;

import com.example.agentic_ai_platform.marketing.entity.MarketingEmailTemplate;
import com.example.agentic_ai_platform.marketing.repository.MarketingEmailTemplateRepository;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/marketing/templates")
public class MarketingTemplateController {

    private static final UUID DEFAULT_ID_1 = UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID DEFAULT_ID_2 = UUID.fromString("00000000-0000-0000-0000-000000000002");

    public record TemplateRecord(
            UUID id,
            UUID tenantId,
            String name,
            String subject,
            String contentHtml,
            String contentText,
            String industry,
            String tone,
            Instant createdAt
    ) {}

    public record CreateTemplateRequest(
            String name,
            String subject,
            String contentHtml,
            String contentText,
            String industry,
            String tone
    ) {}

    private final MarketingEmailTemplateRepository templateRepository;
    private volatile boolean defaultsSeeded = false;

    public MarketingTemplateController(MarketingEmailTemplateRepository templateRepository) {
        this.templateRepository = templateRepository;
    }

    private void ensureDefaultTemplates() {
        if (defaultsSeeded) return;
        synchronized (this) {
            if (defaultsSeeded) return;
            if (!templateRepository.existsById(DEFAULT_ID_1)) {
                templateRepository.save(new MarketingEmailTemplate(
                        DEFAULT_ID_1,
                        null,
                        "Automotive Executive Outreach",
                        "Optimising Supply Chain Latency",
                        "<p>Hi {{firstName}},</p><p>For {{company}}, accelerating manufacturing cycles and reducing ERP data latency is mission-critical.</p><p>We would love to share a 10-minute briefing tailored to your team.</p>",
                        "Hi {{firstName}},\n\nFor {{company}}, accelerating manufacturing cycles and reducing ERP data latency is mission-critical.\n\nWe would love to share a 10-minute briefing tailored to your team.",
                        "Automotive",
                        "EXECUTIVE",
                        Instant.now()
                ));
            }
            if (!templateRepository.existsById(DEFAULT_ID_2)) {
                templateRepository.save(new MarketingEmailTemplate(
                        DEFAULT_ID_2,
                        null,
                        "Technology & Cloud Modernization",
                        "Scalable Architecture Assessment",
                        "<p>Hi {{firstName}},</p><p>Exploring modernized microservices architecture for {{company}}.</p><p>Let's connect for an engineering sync.</p>",
                        "Hi {{firstName}},\n\nExploring modernized microservices architecture for {{company}}.\n\nLet's connect for an engineering sync.",
                        "Technology",
                        "TECHNICAL",
                        Instant.now()
                ));
            }
            defaultsSeeded = true;
        }
    }

    private TemplateRecord toRecord(MarketingEmailTemplate e) {
        return new TemplateRecord(
                e.getId(),
                e.getTenantId(),
                e.getName(),
                e.getSubject(),
                e.getContentHtml(),
                e.getContentText(),
                e.getIndustry(),
                e.getTone(),
                e.getCreatedAt()
        );
    }

    @GetMapping
    public List<TemplateRecord> list(JwtAuthenticationToken auth) {
        ensureDefaultTemplates();
        UUID tenant = tenantId(auth);
        return templateRepository.findVisibleForTenant(tenant).stream()
                .map(this::toRecord)
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TemplateRecord create(@RequestBody CreateTemplateRequest request, JwtAuthenticationToken auth) {
        if (request.name() == null || request.name().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Template name is required");
        }
        UUID tenant = tenantId(auth);
        MarketingEmailTemplate saved = templateRepository.save(new MarketingEmailTemplate(
                UUID.randomUUID(),
                tenant,
                request.name().trim(),
                request.subject() != null ? request.subject() : "",
                request.contentHtml() != null ? request.contentHtml() : "",
                request.contentText() != null ? request.contentText() : "",
                request.industry() != null ? request.industry() : "All",
                request.tone() != null ? request.tone() : "PROFESSIONAL",
                Instant.now()
        ));
        return toRecord(saved);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id, JwtAuthenticationToken auth) {
        UUID tenant = tenantId(auth);
        templateRepository.findById(id).ifPresent(record -> {
            if (record.getTenantId() == null || record.getTenantId().equals(tenant)) {
                templateRepository.delete(record);
            }
        });
    }

    private UUID tenantId(JwtAuthenticationToken auth) {
        try {
            return UUID.fromString(auth.getToken().getClaimAsString("tenant_id"));
        } catch (RuntimeException exception) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Token has no valid tenant_id claim");
        }
    }
}
