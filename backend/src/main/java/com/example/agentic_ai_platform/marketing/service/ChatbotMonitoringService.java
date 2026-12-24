package com.example.agentic_ai_platform.marketing.service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

/**
 * Proxies read-only monitoring queries per tenant to their own configured chatbot monitoring API.
 */
@Service
public class ChatbotMonitoringService {

    private static final Logger log = LoggerFactory.getLogger(ChatbotMonitoringService.class);

    private final TenantMailService tenantMailService;
    private final HttpClient httpClient;
    private final ObjectMapper objectMapper;

    public ChatbotMonitoringService(
            TenantMailService tenantMailService,
            ObjectMapper objectMapper) {
        this.tenantMailService = tenantMailService;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    public boolean isConfigured(UUID tenantId) {
        return tenantMailService.resolveChatbotContext(tenantId).configured();
    }

    public String getBaseUrl(UUID tenantId) {
        return tenantMailService.resolveChatbotContext(tenantId).baseUrl();
    }

    public Map<String, Object> getStats(UUID tenantId) {
        return fetchJson(tenantId, "/stats");
    }

    public Map<String, Object> getConversations(UUID tenantId, int page, int perPage) {
        int safePage = Math.max(1, page);
        int safePerPage = Math.max(1, Math.min(perPage, 100));
        return fetchJson(tenantId, "/conversations?page=" + safePage + "&per_page=" + safePerPage);
    }

    public Map<String, Object> getConversationDetail(UUID tenantId, String conversationId, int page, int perPage) {
        if (conversationId == null || conversationId.isBlank() || !conversationId.matches("[A-Za-z0-9_-]+")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid conversationId");
        }
        int safePage = Math.max(1, page);
        int safePerPage = Math.max(1, Math.min(perPage, 200));
        return fetchJson(tenantId, "/conversations/" + conversationId + "?page=" + safePage + "&per_page=" + safePerPage);
    }

    public Map<String, Object> getProducts(UUID tenantId) {
        return fetchJson(tenantId, "/products");
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> fetchJson(UUID tenantId, String path) {
        TenantMailService.ResolvedChatbotContext cfg = tenantMailService.resolveChatbotContext(tenantId);
        if (!cfg.configured()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Chatbot monitoring is not configured for this workspace");
        }
        try {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(cfg.baseUrl() + path))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", "Bearer " + cfg.token())
                    .header("X-Monitoring-Token", cfg.token())
                    .header("Accept", "application/json")
                    .GET()
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                log.warn("Chatbot monitoring API returned HTTP {} for {}: {}", response.statusCode(), path, response.body());
                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "Chatbot monitoring service returned HTTP " + response.statusCode());
            }
            return objectMapper.readValue(response.body(), Map.class);
        } catch (ResponseStatusException rse) {
            throw rse;
        } catch (Exception e) {
            log.error("Failed querying chatbot monitoring API {}: {}", path, e.getMessage());
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Unable to reach chatbot monitoring service: " + e.getMessage());
        }
    }
}
