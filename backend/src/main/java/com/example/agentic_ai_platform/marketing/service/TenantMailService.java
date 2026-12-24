package com.example.agentic_ai_platform.marketing.service;

import com.example.agentic_ai_platform.auth.entity.Tenant;
import com.example.agentic_ai_platform.auth.repository.TenantRepository;
import com.example.agentic_ai_platform.auth.service.AuthService;
import com.example.agentic_ai_platform.marketing.entity.TenantMailSettings;
import com.example.agentic_ai_platform.marketing.repository.TenantMailSettingsRepository;
import jakarta.mail.internet.MimeMessage;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

/**
 * Resolves per-tenant SMTP / IMAP / Chatbot configurations cleanly,
 * with optional fallback to platform .env defaults for zero-setup onboarding.
 */
@Service
public class TenantMailService {

    public static final UUID DEFENSE_HEALTHCARE_TENANT_ID = UUID.fromString("22222222-2222-2222-2222-222222222205");
    public static final UUID O2I_DRONE_TENANT_ID = UUID.fromString("22222222-2222-2222-2222-222222222206");

    public record ResolvedMailContext(
            JavaMailSender sender,
            boolean smtpConfigured,
            boolean dedicatedSender,
            String fromEmail,
            String fromName,
            String replyToEmail,
            List<String> allowedSenders
    ) {}

    public record ResolvedImapContext(
            boolean enabled,
            boolean dedicatedMailbox,
            String host,
            int port,
            String username,
            String password,
            String folder
    ) {}

    public record ResolvedChatbotContext(
            boolean configured,
            boolean dedicated,
            String baseUrl,
            String token
    ) {}

    public record ResolvedGroqContext(
            boolean configured,
            boolean dedicated,
            String apiKey,
            String model,
            String baseUrl
    ) {}

    public record ResolvedSerpContext(
            boolean configured,
            boolean dedicated,
            String apiKey,
            String country,
            String language
    ) {}

    private final TenantMailSettingsRepository settingsRepository;
    private final TenantRepository tenantRepository;
    private final JavaMailSender fallbackMailSender;

    private final String defaultMailHost;
    private final String defaultFromAddress;
    private final String defaultAllowedSenders;
    private final String defaultImapHost;
    private final int defaultImapPort;
    private final String defaultImapUsername;
    private final String defaultImapPassword;
    private final String defaultImapFolder;
    private final boolean defaultImapEnabled;
    private final String defaultChatbotUrl;
    private final String defaultChatbotToken;
    private final String defaultGroqApiKey;
    private final String defaultGroqModel;
    private final String defaultGroqBaseUrl;
    private final String defaultGeminiApiKey;
    private final String defaultSerpApiKey;
    private final String defaultSerpGl;
    private final String defaultSerpHl;
    private final String defaultPublicBaseUrl;

    private final ConcurrentHashMap<UUID, JavaMailSenderImpl> cachedSenders = new ConcurrentHashMap<>();

    public TenantMailService(
            TenantMailSettingsRepository settingsRepository,
            TenantRepository tenantRepository,
            JavaMailSender fallbackMailSender,
            @Value("${spring.mail.host:}") String defaultMailHost,
            @Value("${spring.mail.from:verified-sender@example.com}") String defaultFromAddress,
            @Value("${app.marketing.allowed-senders:}") String defaultAllowedSenders,
            @Value("${app.mail.imap.host:${spring.mail.host:}}") String defaultImapHost,
            @Value("${app.mail.imap.port:993}") int defaultImapPort,
            @Value("${app.mail.imap.username:${spring.mail.username:}}") String defaultImapUsername,
            @Value("${app.mail.imap.password:${spring.mail.password:}}") String defaultImapPassword,
            @Value("${app.mail.imap.folder:INBOX}") String defaultImapFolder,
            @Value("${app.mail.imap.enabled:true}") boolean defaultImapEnabled,
            @Value("${app.marketing.chatbot-monitoring.base-url:https://ihp.ind.in/chatbot-api/monitoring}") String defaultChatbotUrl,
            @Value("${app.marketing.chatbot-monitoring.token:}") String defaultChatbotToken,
            @Value("${app.ai.groq-api-key:}") String defaultGroqApiKey,
            @Value("${app.ai.groq-model:openai/gpt-oss-120b}") String defaultGroqModel,
            @Value("${app.ai.groq-base-url:https://api.groq.com/openai/v1}") String defaultGroqBaseUrl,
            @Value("${app.ai.gemini-api-key:}") String defaultGeminiApiKey,
            @Value("${app.seo.serpapi-key:}") String defaultSerpApiKey,
            @Value("${app.seo.serpapi-gl:us}") String defaultSerpGl,
            @Value("${app.seo.serpapi-hl:en}") String defaultSerpHl,
            @Value("${app.marketing.tracking.base-url:http://localhost:9095}") String defaultPublicBaseUrl) {
        this.settingsRepository = settingsRepository;
        this.tenantRepository = tenantRepository;
        this.fallbackMailSender = fallbackMailSender;
        this.defaultMailHost = safeTrim(defaultMailHost);
        this.defaultFromAddress = safeTrim(defaultFromAddress);
        this.defaultAllowedSenders = safeTrim(defaultAllowedSenders);
        this.defaultImapHost = safeTrim(defaultImapHost);
        this.defaultImapPort = defaultImapPort;
        this.defaultImapUsername = safeTrim(defaultImapUsername);
        this.defaultImapPassword = defaultImapPassword != null ? defaultImapPassword : "";
        this.defaultImapFolder = !safeTrim(defaultImapFolder).isBlank() ? safeTrim(defaultImapFolder) : "INBOX";
        this.defaultImapEnabled = defaultImapEnabled;
        this.defaultChatbotUrl = safeTrim(defaultChatbotUrl).replaceAll("/+$", "");
        this.defaultChatbotToken = safeTrim(defaultChatbotToken);
        this.defaultGroqApiKey = safeTrim(defaultGroqApiKey);
        this.defaultGroqModel = hasText(defaultGroqModel) ? defaultGroqModel.trim() : "openai/gpt-oss-120b";
        this.defaultGroqBaseUrl = hasText(defaultGroqBaseUrl) ? defaultGroqBaseUrl.trim().replaceAll("/+$", "") : "https://api.groq.com/openai/v1";
        this.defaultGeminiApiKey = safeTrim(defaultGeminiApiKey);
        this.defaultSerpApiKey = safeTrim(defaultSerpApiKey);
        this.defaultSerpGl = hasText(defaultSerpGl) ? defaultSerpGl.trim() : "us";
        this.defaultSerpHl = hasText(defaultSerpHl) ? defaultSerpHl.trim() : "en";
        this.defaultPublicBaseUrl = safeTrim(defaultPublicBaseUrl).replaceAll("/+$", "");
    }

    public ResolvedMailContext resolveMailContext(UUID tenantId) {
        TenantMailSettings cfg = tenantId != null ? settingsRepository.findById(tenantId).orElse(null) : null;
        Tenant tenant = tenantId != null ? tenantRepository.findById(tenantId).orElse(null) : null;
        String brandName = tenant != null && hasText(tenant.getName()) ? tenant.getName().trim() : "O2i Enterprise AI";

        if (cfg != null && hasText(cfg.getSmtpHost()) && hasText(cfg.getSmtpUsername()) && hasText(cfg.getSmtpPassword())) {
            JavaMailSenderImpl dedicated = cachedSenders.computeIfAbsent(tenantId, k -> buildCustomSender(cfg));
            String fromEmail = hasText(cfg.getFromEmail()) ? cfg.getFromEmail().trim() : cfg.getSmtpUsername().trim();
            String fromName = hasText(cfg.getFromName()) ? cfg.getFromName().trim() : brandName;
            String replyTo = hasText(cfg.getReplyToEmail()) ? cfg.getReplyToEmail().trim() : fromEmail;
            return new ResolvedMailContext(
                    dedicated,
                    true,
                    true,
                    fromEmail,
                    fromName,
                    replyTo,
                    List.of(fromEmail)
            );
        }

        List<String> allowed = new ArrayList<>();
        if (hasText(defaultFromAddress)) allowed.add(defaultFromAddress);
        if (hasText(defaultAllowedSenders)) {
            for (String s : defaultAllowedSenders.split(",")) {
                String t = s.trim();
                if (!t.isEmpty() && !allowed.contains(t)) allowed.add(t);
            }
        }
        String customFromName = (cfg != null && hasText(cfg.getFromName()))
                ? cfg.getFromName().trim()
                : (AuthService.DEFAULT_MASTER_TENANT_ID.equals(tenantId) ? "O2i Enterprise AI" : brandName);
        String customReplyTo = (cfg != null && hasText(cfg.getReplyToEmail())) ? cfg.getReplyToEmail().trim() : "";

        return new ResolvedMailContext(
                fallbackMailSender,
                hasText(defaultMailHost),
                false,
                hasText(defaultFromAddress) ? defaultFromAddress : "verified-sender@example.com",
                customFromName,
                customReplyTo,
                allowed
        );
    }

    public ResolvedImapContext resolveImapContext(UUID tenantId) {
        TenantMailSettings cfg = tenantId != null ? settingsRepository.findById(tenantId).orElse(null) : null;
        if (cfg != null) {
            String host = hasText(cfg.getImapHost()) ? cfg.getImapHost().trim() : safeTrim(cfg.getSmtpHost());
            String user = hasText(cfg.getImapUsername()) ? cfg.getImapUsername().trim() : safeTrim(cfg.getSmtpUsername());
            String pass = hasText(cfg.getImapPassword()) ? cfg.getImapPassword() : safeTrim(cfg.getSmtpPassword());
            int port = cfg.getImapPort() != null && cfg.getImapPort() > 0 ? cfg.getImapPort() : 993;
            if (hasText(host) && hasText(user) && hasText(pass)) {
                return new ResolvedImapContext(cfg.isImapEnabled(), true, host, port, user, pass, defaultImapFolder);
            }
        }
        // O2i Master, O2i - Defense - Health Care, and O2i-Drone inherit the .env IMAP inbox unless another workspace adds its own IMAP in UI Env
        boolean allowDefaultImap = AuthService.DEFAULT_MASTER_TENANT_ID.equals(tenantId)
                || DEFENSE_HEALTHCARE_TENANT_ID.equals(tenantId)
                || O2I_DRONE_TENANT_ID.equals(tenantId);
        boolean ok = allowDefaultImap && defaultImapEnabled
                && hasText(defaultImapHost) && hasText(defaultImapUsername) && hasText(defaultImapPassword);
        return new ResolvedImapContext(ok, false, defaultImapHost, defaultImapPort, defaultImapUsername, defaultImapPassword, defaultImapFolder);
    }

    public ResolvedChatbotContext resolveChatbotContext(UUID tenantId) {
        TenantMailSettings cfg = tenantId != null ? settingsRepository.findById(tenantId).orElse(null) : null;
        if (cfg != null && hasText(cfg.getChatbotApiUrl()) && hasText(cfg.getChatbotApiToken())) {
            return new ResolvedChatbotContext(
                    true,
                    true,
                    cfg.getChatbotApiUrl().trim().replaceAll("/+$", ""),
                    cfg.getChatbotApiToken().trim()
            );
        }
        // Only the Master O2i workspace inherits global .env chatbot monitoring by default
        if (AuthService.DEFAULT_MASTER_TENANT_ID.equals(tenantId)
                && hasText(defaultChatbotUrl)
                && hasText(defaultChatbotToken)) {
            return new ResolvedChatbotContext(true, false, defaultChatbotUrl, defaultChatbotToken);
        }
        return new ResolvedChatbotContext(false, false, "", "");
    }

    public ResolvedGroqContext resolveGroqContext(UUID tenantId) {
        TenantMailSettings cfg = tenantId != null ? settingsRepository.findById(tenantId).orElse(null) : null;
        if (cfg != null && hasText(cfg.getGroqApiKey())) {
            String model = hasText(cfg.getGroqModel()) ? cfg.getGroqModel().trim() : defaultGroqModel;
            return new ResolvedGroqContext(true, true, cfg.getGroqApiKey().trim(), model, defaultGroqBaseUrl);
        }
        String model = (cfg != null && hasText(cfg.getGroqModel())) ? cfg.getGroqModel().trim() : defaultGroqModel;
        return new ResolvedGroqContext(hasText(defaultGroqApiKey), false, defaultGroqApiKey, model, defaultGroqBaseUrl);
    }

    public String resolveGeminiApiKey(UUID tenantId) {
        TenantMailSettings cfg = tenantId != null ? settingsRepository.findById(tenantId).orElse(null) : null;
        if (cfg != null && hasText(cfg.getGeminiApiKey())) {
            return cfg.getGeminiApiKey().trim();
        }
        return defaultGeminiApiKey;
    }

    public ResolvedSerpContext resolveSerpContext(UUID tenantId) {
        TenantMailSettings cfg = tenantId != null ? settingsRepository.findById(tenantId).orElse(null) : null;
        String gl = (cfg != null && hasText(cfg.getSerpApiGl())) ? cfg.getSerpApiGl().trim() : defaultSerpGl;
        String hl = (cfg != null && hasText(cfg.getSerpApiHl())) ? cfg.getSerpApiHl().trim() : defaultSerpHl;
        if (cfg != null && hasText(cfg.getSerpApiKey())) {
            return new ResolvedSerpContext(true, true, cfg.getSerpApiKey().trim(), gl, hl);
        }
        return new ResolvedSerpContext(hasText(defaultSerpApiKey), false, defaultSerpApiKey, gl, hl);
    }

    public Map<String, Object> getSettingsDto(UUID tenantId) {
        TenantMailSettings cfg = settingsRepository.findById(tenantId).orElse(null);
        ResolvedMailContext mail = resolveMailContext(tenantId);
        ResolvedImapContext imap = resolveImapContext(tenantId);
        ResolvedChatbotContext chat = resolveChatbotContext(tenantId);
        ResolvedGroqContext groq = resolveGroqContext(tenantId);
        ResolvedSerpContext serp = resolveSerpContext(tenantId);
        String geminiKey = resolveGeminiApiKey(tenantId);

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("dedicatedSender", mail.dedicatedSender());
        m.put("smtpConfigured", mail.smtpConfigured());
        m.put("effectiveFromEmail", mail.fromEmail());
        m.put("effectiveFromName", mail.fromName());
        m.put("smtpHost", cfg != null ? safeTrim(cfg.getSmtpHost()) : "");
        m.put("smtpPort", cfg != null && cfg.getSmtpPort() != null ? cfg.getSmtpPort() : 465);
        m.put("smtpUsername", cfg != null ? safeTrim(cfg.getSmtpUsername()) : "");
        m.put("hasSmtpPassword", cfg != null && hasText(cfg.getSmtpPassword()));
        m.put("smtpSsl", cfg == null || cfg.isSmtpSsl());
        m.put("smtpStarttls", cfg != null && cfg.isSmtpStarttls());
        m.put("fromEmail", cfg != null ? safeTrim(cfg.getFromEmail()) : "");
        m.put("fromName", cfg != null ? safeTrim(cfg.getFromName()) : mail.fromName());
        m.put("replyToEmail", cfg != null ? safeTrim(cfg.getReplyToEmail()) : "");
        m.put("imapHost", cfg != null ? safeTrim(cfg.getImapHost()) : "");
        m.put("imapPort", cfg != null && cfg.getImapPort() != null ? cfg.getImapPort() : 993);
        m.put("imapUsername", cfg != null ? safeTrim(cfg.getImapUsername()) : "");
        m.put("hasImapPassword", cfg != null && hasText(cfg.getImapPassword()));
        m.put("imapConfigured", imap.enabled());
        m.put("imapEnabled", cfg == null || cfg.isImapEnabled());
        m.put("dedicatedImap", imap.dedicatedMailbox());
        m.put("chatbotConfigured", chat.configured());
        m.put("chatbotApiUrl", cfg != null ? safeTrim(cfg.getChatbotApiUrl()) : (chat.configured() ? chat.baseUrl() : ""));
        m.put("hasChatbotToken", cfg != null && hasText(cfg.getChatbotApiToken()));
        m.put("groqConfigured", groq.configured());
        m.put("dedicatedGroq", groq.dedicated());
        m.put("hasGroqApiKey", cfg != null && hasText(cfg.getGroqApiKey()));
        m.put("groqModel", groq.model());
        m.put("geminiConfigured", hasText(geminiKey));
        m.put("hasGeminiApiKey", cfg != null && hasText(cfg.getGeminiApiKey()));
        m.put("serpConfigured", serp.configured());
        m.put("dedicatedSerp", serp.dedicated());
        m.put("hasSerpApiKey", cfg != null && hasText(cfg.getSerpApiKey()));
        m.put("serpApiGl", serp.country());
        m.put("serpApiHl", serp.language());
        m.put("publicBaseUrl", (cfg != null && hasText(cfg.getPublicBaseUrl())) ? cfg.getPublicBaseUrl().trim() : defaultPublicBaseUrl);
        return m;
    }

    public Map<String, Object> updateSettings(UUID tenantId, Map<String, Object> req) {
        TenantMailSettings cfg = settingsRepository.findById(tenantId).orElseGet(() -> new TenantMailSettings(tenantId));

        if (req.containsKey("smtpHost")) cfg.setSmtpHost(str(req.get("smtpHost")));
        if (req.containsKey("smtpPort") && req.get("smtpPort") != null) {
            try { cfg.setSmtpPort(Integer.parseInt(req.get("smtpPort").toString().trim())); } catch (Exception ignored) {}
        }
        if (req.containsKey("smtpUsername")) cfg.setSmtpUsername(str(req.get("smtpUsername")));
        String newSmtpPass = str(req.get("smtpPassword"));
        if (!newSmtpPass.isBlank()) cfg.setSmtpPassword(newSmtpPass);
        if (req.containsKey("smtpSsl") && req.get("smtpSsl") != null) cfg.setSmtpSsl(Boolean.parseBoolean(req.get("smtpSsl").toString()));
        if (req.containsKey("smtpStarttls") && req.get("smtpStarttls") != null) cfg.setSmtpStarttls(Boolean.parseBoolean(req.get("smtpStarttls").toString()));

        if (req.containsKey("fromEmail")) cfg.setFromEmail(str(req.get("fromEmail")));
        if (req.containsKey("fromName")) cfg.setFromName(str(req.get("fromName")));
        if (req.containsKey("replyToEmail")) cfg.setReplyToEmail(str(req.get("replyToEmail")));

        if (req.containsKey("imapHost")) cfg.setImapHost(str(req.get("imapHost")));
        if (req.containsKey("imapPort") && req.get("imapPort") != null) {
            try { cfg.setImapPort(Integer.parseInt(req.get("imapPort").toString().trim())); } catch (Exception ignored) {}
        }
        if (req.containsKey("imapUsername")) cfg.setImapUsername(str(req.get("imapUsername")));
        String newImapPass = str(req.get("imapPassword"));
        if (!newImapPass.isBlank()) cfg.setImapPassword(newImapPass);
        if (req.containsKey("imapEnabled") && req.get("imapEnabled") != null) cfg.setImapEnabled(Boolean.parseBoolean(req.get("imapEnabled").toString()));

        if (req.containsKey("chatbotApiUrl")) cfg.setChatbotApiUrl(str(req.get("chatbotApiUrl")));
        String newChatToken = str(req.get("chatbotApiToken"));
        if (!newChatToken.isBlank()) cfg.setChatbotApiToken(newChatToken);

        String newGroqKey = str(req.get("groqApiKey"));
        if (!newGroqKey.isBlank()) cfg.setGroqApiKey(newGroqKey);
        if (req.containsKey("groqModel")) cfg.setGroqModel(str(req.get("groqModel")));
        String newGeminiKey = str(req.get("geminiApiKey"));
        if (!newGeminiKey.isBlank()) cfg.setGeminiApiKey(newGeminiKey);
        String newSerpKey = str(req.get("serpApiKey"));
        if (!newSerpKey.isBlank()) cfg.setSerpApiKey(newSerpKey);
        if (req.containsKey("serpApiGl")) cfg.setSerpApiGl(str(req.get("serpApiGl")));
        if (req.containsKey("serpApiHl")) cfg.setSerpApiHl(str(req.get("serpApiHl")));
        if (req.containsKey("publicBaseUrl")) cfg.setPublicBaseUrl(str(req.get("publicBaseUrl")).replaceAll("/+$", ""));

        cfg.setUpdatedAt(Instant.now());
        settingsRepository.save(cfg);
        cachedSenders.remove(tenantId);
        return getSettingsDto(tenantId);
    }

    public Map<String, Object> sendTestEmail(UUID tenantId, String recipientEmail) throws Exception {
        ResolvedMailContext ctx = resolveMailContext(tenantId);
        if (!ctx.smtpConfigured()) {
            throw new IllegalStateException("No SMTP server configured for this workspace or platform.");
        }
        MimeMessage msg = ctx.sender().createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(msg, false, "UTF-8");
        helper.setFrom(ctx.fromEmail(), ctx.fromName());
        helper.setTo(recipientEmail.trim());
        if (hasText(ctx.replyToEmail())) helper.setReplyTo(ctx.replyToEmail());
        helper.setSubject("O2i Mail Configuration Test · " + ctx.fromName());
        helper.setText("Success! Your workspace email sender (" + ctx.fromEmail() + ") is working cleanly.", false);
        ctx.sender().send(msg);
        return Map.of(
                "ok", true,
                "from", ctx.fromEmail(),
                "dedicated", ctx.dedicatedSender(),
                "to", recipientEmail.trim()
        );
    }

    private static JavaMailSenderImpl buildCustomSender(TenantMailSettings cfg) {
        JavaMailSenderImpl impl = new JavaMailSenderImpl();
        impl.setHost(cfg.getSmtpHost().trim());
        impl.setPort(cfg.getSmtpPort() != null && cfg.getSmtpPort() > 0 ? cfg.getSmtpPort() : (cfg.isSmtpSsl() ? 465 : 587));
        impl.setUsername(cfg.getSmtpUsername().trim());
        impl.setPassword(cfg.getSmtpPassword());
        Properties props = impl.getJavaMailProperties();
        props.put("mail.smtp.auth", String.valueOf(cfg.isSmtpAuth()));
        props.put("mail.smtp.ssl.enable", String.valueOf(cfg.isSmtpSsl()));
        props.put("mail.smtp.starttls.enable", String.valueOf(cfg.isSmtpStarttls()));
        props.put("mail.smtp.connectiontimeout", "10000");
        props.put("mail.smtp.timeout", "10000");
        return impl;
    }

    private static String safeTrim(String s) { return s == null ? "" : s.trim(); }
    private static boolean hasText(String s) { return s != null && !s.isBlank(); }
    private static String str(Object o) { return o == null ? "" : o.toString().trim(); }
}
