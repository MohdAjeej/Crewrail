package com.example.agentic_ai_platform.strategy.controller;

import com.example.agentic_ai_platform.strategy.service.StrategyWorkspaceService;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping({"/api/strategy", "/api/marketing/strategy"})
public class StrategyWorkspaceController {

    private static final Logger log = LoggerFactory.getLogger(StrategyWorkspaceController.class);
    private final StrategyWorkspaceService service;

    public StrategyWorkspaceController(StrategyWorkspaceService service) {
        this.service = service;
    }

    @GetMapping("/overview")
    public Map<String, Object> overview(JwtAuthenticationToken auth) {
        return service.getOverview(tenantId(auth));
    }

    @PostMapping("/goals")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> createGoal(@RequestBody Map<String, Object> body, JwtAuthenticationToken auth) {
        try {
            return service.createGoal(tenantId(auth), body);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    @PutMapping("/goals/{goalId}")
    public Map<String, Object> updateGoal(
            @PathVariable UUID goalId,
            @RequestBody Map<String, Object> body,
            JwtAuthenticationToken auth) {
        try {
            return service.updateGoal(tenantId(auth), goalId, body);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, e.getMessage());
        }
    }

    @DeleteMapping("/goals/{goalId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteGoal(@PathVariable UUID goalId, JwtAuthenticationToken auth) {
        try {
            service.deleteGoal(tenantId(auth), goalId);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, e.getMessage());
        }
    }

    @PostMapping("/goals/{goalId}/targets")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> addTarget(
            @PathVariable UUID goalId,
            @RequestBody Map<String, Object> body,
            JwtAuthenticationToken auth) {
        try {
            return service.addTarget(tenantId(auth), goalId, body);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    @PutMapping("/targets/{targetId}")
    public Map<String, Object> updateTarget(
            @PathVariable UUID targetId,
            @RequestBody Map<String, Object> body,
            JwtAuthenticationToken auth) {
        try {
            return service.updateTarget(tenantId(auth), targetId, body);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, e.getMessage());
        }
    }

    @DeleteMapping("/targets/{targetId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTarget(@PathVariable UUID targetId, JwtAuthenticationToken auth) {
        service.deleteTarget(tenantId(auth), targetId);
    }

    @PostMapping("/action-plans")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> createActionPlan(@RequestBody Map<String, Object> body, JwtAuthenticationToken auth) {
        try {
            return service.createActionPlan(tenantId(auth), body);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    @PutMapping("/action-plans/{planId}")
    public Map<String, Object> updateActionPlan(
            @PathVariable UUID planId,
            @RequestBody Map<String, Object> body,
            JwtAuthenticationToken auth) {
        try {
            return service.updateActionPlan(tenantId(auth), planId, body);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, e.getMessage());
        }
    }

    @DeleteMapping("/action-plans/{planId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteActionPlan(@PathVariable UUID planId, JwtAuthenticationToken auth) {
        service.deleteActionPlan(tenantId(auth), planId);
    }

    @PostMapping("/ai-generate")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> generateWithAi(@RequestBody(required = false) Map<String, Object> body, JwtAuthenticationToken auth) {
        String objective = body != null && body.get("objective") != null ? body.get("objective").toString() : "";
        try {
            return service.generateWithAi(tenantId(auth), objective);
        } catch (ResponseStatusException rse) {
            throw rse;
        } catch (Exception e) {
            log.error("AI Goal & Plan generation error", e);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    e.getMessage() != null ? e.getMessage() : "Could not generate AI Goal & Plan");
        }
    }

    private UUID tenantId(JwtAuthenticationToken auth) {
        try {
            return UUID.fromString(auth.getToken().getClaimAsString("tenant_id"));
        } catch (RuntimeException e) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Token has no valid tenant_id claim");
        }
    }
}
