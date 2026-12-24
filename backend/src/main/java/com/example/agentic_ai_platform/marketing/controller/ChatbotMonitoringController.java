package com.example.agentic_ai_platform.marketing.controller;

import com.example.agentic_ai_platform.marketing.service.ChatbotMonitoringService;
import com.example.agentic_ai_platform.marketing.service.TenantMailService;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/marketing/chatbot-monitoring")
public class ChatbotMonitoringController {

    private final ChatbotMonitoringService monitoringService;
    private final TenantMailService tenantMailService;

    public ChatbotMonitoringController(
            ChatbotMonitoringService monitoringService,
            TenantMailService tenantMailService) {
        this.monitoringService = monitoringService;
        this.tenantMailService = tenantMailService;
    }

    private UUID requireTenant(JwtAuthenticationToken auth) {
        try {
            return UUID.fromString(auth.getToken().getClaimAsString("tenant_id"));
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Tenant claim is missing");
        }
    }

    @GetMapping("/status")
    public Map<String, Object> status(JwtAuthenticationToken auth) {
        UUID tenant = requireTenant(auth);
        return Map.of(
                "configured", monitoringService.isConfigured(tenant),
                "baseUrl", monitoringService.getBaseUrl(tenant));
    }

    @PutMapping("/settings")
    public Map<String, Object> updateChatbotSettings(
            @RequestBody Map<String, Object> req,
            JwtAuthenticationToken auth) {
        UUID tenant = requireTenant(auth);
        tenantMailService.updateSettings(tenant, Map.of(
                "chatbotApiUrl", req.getOrDefault("chatbotApiUrl", ""),
                "chatbotApiToken", req.getOrDefault("chatbotApiToken", "")
        ));
        return Map.of(
                "configured", monitoringService.isConfigured(tenant),
                "baseUrl", monitoringService.getBaseUrl(tenant));
    }

    @GetMapping("/stats")
    public Map<String, Object> stats(JwtAuthenticationToken auth) {
        return monitoringService.getStats(requireTenant(auth));
    }

    @GetMapping("/conversations")
    public Map<String, Object> conversations(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int perPage,
            JwtAuthenticationToken auth) {
        return monitoringService.getConversations(requireTenant(auth), page, perPage);
    }

    @GetMapping("/conversations/{conversationId}")
    public Map<String, Object> conversationDetail(
            @PathVariable String conversationId,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "50") int perPage,
            JwtAuthenticationToken auth) {
        return monitoringService.getConversationDetail(requireTenant(auth), conversationId, page, perPage);
    }

    @GetMapping("/products")
    public Map<String, Object> products(JwtAuthenticationToken auth) {
        return monitoringService.getProducts(requireTenant(auth));
    }
}
