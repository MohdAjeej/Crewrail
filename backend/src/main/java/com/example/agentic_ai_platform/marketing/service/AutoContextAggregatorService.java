package com.example.agentic_ai_platform.marketing.service;

import com.example.agentic_ai_platform.documents.entity.Document;
import com.example.agentic_ai_platform.documents.repository.DocumentRepository;
import com.example.agentic_ai_platform.marketing.entity.Customer360Account;
import com.example.agentic_ai_platform.marketing.entity.MarketingCustomerList;
import com.example.agentic_ai_platform.marketing.entity.MarketingProposal;
import com.example.agentic_ai_platform.marketing.entity.SeoKeyword;
import com.example.agentic_ai_platform.marketing.repository.Customer360Repository;
import com.example.agentic_ai_platform.marketing.repository.MarketingCustomerListRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingProposalRepository;
import com.example.agentic_ai_platform.marketing.repository.SeoKeywordRepository;
import java.io.ByteArrayInputStream;
import java.net.InetAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.apache.tika.Tika;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Automatically gathers grounded marketing, product, audience, and customer signals
 * from existing platform repositories (documents, proposals, customer lists, SEO, chatbot)
 * or an optional external product URL so users can generate brochures & videos with zero manual typing.
 */
@Service
public class AutoContextAggregatorService {

    private static final Logger log = LoggerFactory.getLogger(AutoContextAggregatorService.class);
    private static final int MAX_CONTEXT_CHARS = 7500;

    private final DocumentRepository documentRepository;
    private final MarketingProposalRepository proposalRepository;
    private final MarketingCustomerListRepository customerListRepository;
    private final Customer360Repository customer360Repository;
    private final SeoKeywordRepository seoKeywordRepository;
    private final ChatbotMonitoringService chatbotMonitoringService;
    private final Tika tika = new Tika();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    public record AggregatedContext(
            String suggestedTitle,
            String targetAudience,
            String contextText,
            String sourcesSummary
    ) {}

    public AutoContextAggregatorService(
            DocumentRepository documentRepository,
            MarketingProposalRepository proposalRepository,
            MarketingCustomerListRepository customerListRepository,
            Customer360Repository customer360Repository,
            SeoKeywordRepository seoKeywordRepository,
            ChatbotMonitoringService chatbotMonitoringService) {
        this.documentRepository = documentRepository;
        this.proposalRepository = proposalRepository;
        this.customerListRepository = customerListRepository;
        this.customer360Repository = customer360Repository;
        this.seoKeywordRepository = seoKeywordRepository;
        this.chatbotMonitoringService = chatbotMonitoringService;
    }

    public Map<String, Object> inspectAvailableSources(UUID tenantId) {
        List<Document> allDocs = documentRepository.findAllByTenantIdOrderByCreatedAtDesc(tenantId);
        List<Document> textDocs = allDocs.stream()
                .filter(d -> d.getExtractedText() != null && !d.getExtractedText().isBlank())
                .toList();
        List<MarketingProposal> proposals = proposalRepository.findAllByTenantIdOrderByUpdatedAtDesc(tenantId);
        List<MarketingCustomerList> lists = customerListRepository.findAllByTenantIdOrderByUpdatedAtDesc(tenantId);
        List<Customer360Account> accounts = customer360Repository.findAllByTenantId(tenantId);
        List<SeoKeyword> keywords = seoKeywordRepository.findAllByTenantIdOrderByKeywordAsc(tenantId);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("documentCount", textDocs.size());
        result.put("proposalCount", proposals.size());
        result.put("customerListCount", lists.size());
        result.put("accountCount", accounts.size());
        result.put("seoKeywordCount", keywords.size());
        result.put("chatbotConfigured", chatbotMonitoringService.isConfigured(tenantId));
        result.put("documents", textDocs.stream().limit(25).map(d -> Map.of(
                "id", d.getId().toString(),
                "name", d.getOriginalFilename(),
                "source", d.getSource() != null ? d.getSource() : "Document"
        )).toList());
        result.put("proposals", proposals.stream().limit(20).map(p -> Map.of(
                "id", p.getId().toString(),
                "clientCompany", p.getClientCompany(),
                "industry", p.getIndustry()
        )).toList());
        result.put("customerLists", lists.stream().limit(20).map(l -> Map.of(
                "id", l.getId().toString(),
                "name", l.getName(),
                "segment", l.getSegment() != null ? l.getSegment() : "All"
        )).toList());
        return result;
    }

    public AggregatedContext gatherContext(
            UUID tenantId,
            String sourceMode,
            UUID sourceId,
            String sourceUrl,
            String customNotes) {

        String mode = sourceMode != null ? sourceMode.trim().toUpperCase() : "AUTO_ALL";
        StringBuilder sb = new StringBuilder();
        List<String> used = new ArrayList<>();
        String suggestedTitle = "Enterprise Solutions Overview";
        String targetAudience = "Enterprise Decision Makers";

        // 0. Prompt-Only mode OR user-provided brief/script always gets top priority before background sources
        boolean hasCustomNotes = customNotes != null && !customNotes.isBlank();
        boolean detailedPrompt = hasCustomNotes && customNotes.trim().length() >= 120;
        if ("PROMPT_ONLY".equals(mode)) {
            String notes = hasCustomNotes ? truncate(customNotes.trim(), MAX_CONTEXT_CHARS - 120) : "Enterprise AI platform corporate overview";
            suggestedTitle = derivePromptTitle(notes, "Custom Video Presentation");
            sb.append("=== USER VIDEO SCRIPT & CREATIVE DIRECTION (FOLLOW STRICTLY) ===\n")
                    .append(notes).append("\n\n");
            used.add("Custom Prompt & Uploaded Visuals");
            return new AggregatedContext(suggestedTitle, targetAudience, truncate(sb.toString(), MAX_CONTEXT_CHARS), String.join(" · ", used));
        }
        if (hasCustomNotes) {
            sb.append("=== PRIMARY USER BRIEF & DIALOGUE SCRIPT (HIGHEST PRIORITY) ===\n")
                    .append(truncate(customNotes.trim(), 4500)).append("\n\n");
            used.add("Custom Brief & Script");
            if (detailedPrompt) {
                suggestedTitle = derivePromptTitle(customNotes, suggestedTitle);
            }
        }

        // 1. Specific focus source (if selected)
        if ("CATALOG_ASSET".equals(mode) && sourceId != null) {
            documentRepository.findById(sourceId)
                    .filter(d -> d.getTenantId().equals(tenantId))
                    .ifPresent(doc -> {
                        sb.append("=== PRIMARY DOCUMENT / CATALOG: ").append(doc.getOriginalFilename()).append(" ===\n");
                        sb.append(truncate(doc.getExtractedText(), 7000)).append("\n\n");
                        used.add("Document: " + doc.getOriginalFilename());
                    });
            suggestedTitle = documentRepository.findById(sourceId)
                    .map(d -> stripExtension(d.getOriginalFilename()))
                    .orElse(suggestedTitle);
        } else if ("PROPOSAL".equals(mode) && sourceId != null) {
            MarketingProposal prop = proposalRepository.findByIdAndTenantId(sourceId, tenantId).orElse(null);
            if (prop != null) {
                suggestedTitle = prop.getClientCompany() + " — Solution Brief";
                targetAudience = prop.getIndustry() + " Leaders (" + prop.getClientCompany() + ")";
                sb.append("=== PRIMARY PROPOSAL ===\n");
                sb.append("Client: ").append(prop.getClientCompany()).append("\n");
                sb.append("Industry: ").append(prop.getIndustry()).append("\n");
                sb.append("Use Case: ").append(prop.getUseCase()).append("\n");
                sb.append("Services: ").append(prop.getServicesJson()).append("\n");
                sb.append("Timeline: ").append(prop.getTimeline()).append("\n");
                sb.append("Details: ").append(truncate(prop.getContentJson(), 5000)).append("\n\n");
                used.add("Proposal: " + prop.getClientCompany());
            }
        } else if ("CUSTOMER_LIST".equals(mode) && sourceId != null) {
            MarketingCustomerList list = customerListRepository.findByIdAndTenantId(sourceId, tenantId).orElse(null);
            if (list != null) {
                suggestedTitle = list.getName() + " — Executive Brief";
                targetAudience = (list.getSegment() != null ? list.getSegment() + " — " : "") + list.getName();
                sb.append("=== TARGET AUDIENCE SEGMENT ===\n");
                sb.append("List Name: ").append(list.getName()).append("\n");
                sb.append("Segment: ").append(list.getSegment()).append("\n");
                if (list.getDescription() != null) {
                    sb.append("Description: ").append(list.getDescription()).append("\n");
                }
                var members = customerListRepository.findMembersByListAndTenant(list.getId(), tenantId);
                if (!members.isEmpty()) {
                    String companies = members.stream()
                            .map(m -> m.getCompany() != null && !m.getCompany().isBlank() ? m.getCompany() : m.getEmail())
                            .distinct().limit(12).collect(Collectors.joining(", "));
                    sb.append("Sample Target Organizations: ").append(companies).append("\n");
                }
                sb.append("\n");
                used.add("Customer List: " + list.getName());
            }
        } else if ("WEBSITE_URL".equals(mode) && sourceUrl != null && !sourceUrl.isBlank()) {
            String fetched = fetchWebPageText(sourceUrl.trim());
            if (!fetched.isBlank()) {
                sb.append("=== WEBSITE SOURCE (").append(sourceUrl.trim()).append(") ===\n");
                sb.append(truncate(fetched, 7000)).append("\n\n");
                used.add("Website: " + sourceUrl.trim());
                suggestedTitle = "Solutions Spotlight";
            }
        }

        // 2. Prioritize Marketing Assets first; fall back to other uploaded docs if no marketing collateral exists yet
        List<Document> allTextDocs = documentRepository.findAllByTenantIdOrderByCreatedAtDesc(tenantId).stream()
                .filter(d -> d.getExtractedText() != null && !d.getExtractedText().isBlank())
                .filter(d -> sourceId == null || !d.getId().equals(sourceId))
                .toList();
        List<Document> marketingDocs = allTextDocs.stream()
                .filter(d -> "MARKETING_ASSET".equals(d.getDocumentType()))
                .toList();
        List<Document> docs = (marketingDocs.isEmpty() ? allTextDocs : marketingDocs).stream()
                .limit(detailedPrompt ? 2 : ("AUTO_ALL".equals(mode) ? 4 : 2))
                .toList();
        if (!docs.isEmpty()) {
            sb.append("=== PLATFORM DOCUMENTS & CATALOGS ===\n");
            int count = 0;
            int docCharLimit = detailedPrompt ? 600 : ("AUTO_ALL".equals(mode) ? 1400 : 800);
            for (Document doc : docs) {
                sb.append("- ").append(doc.getOriginalFilename()).append(":\n")
                        .append(truncate(doc.getExtractedText(), docCharLimit)).append("\n\n");
                count++;
                if (!detailedPrompt && "AUTO_ALL".equals(mode) && count == 1 && "MARKETING_ASSET".equals(doc.getDocumentType())) {
                    suggestedTitle = stripExtension(doc.getOriginalFilename()) + " Overview";
                }
            }
            used.add(count + " Uploaded Docs/Catalogs");
        }

        // 3. Proposals context
        List<MarketingProposal> proposals = proposalRepository.findAllByTenantIdOrderByUpdatedAtDesc(tenantId).stream()
                .filter(p -> sourceId == null || !p.getId().equals(sourceId))
                .limit("AUTO_ALL".equals(mode) ? 4 : 2)
                .toList();
        if (!proposals.isEmpty()) {
            sb.append("=== ACTIVE PROPOSALS & USE CASES ===\n");
            for (MarketingProposal p : proposals) {
                sb.append("- ").append(p.getClientCompany()).append(" (").append(p.getIndustry()).append("): ")
                        .append(truncate(p.getUseCase(), 300)).append("\n");
            }
            sb.append("\n");
            used.add(proposals.size() + " Proposals");
        }

        // 4. Customer 360 & Target Lists
        List<Customer360Account> accounts = customer360Repository.findAllByTenantId(tenantId).stream().limit(6).toList();
        if (!accounts.isEmpty()) {
            sb.append("=== KEY CUSTOMER PROFILES ===\n");
            for (Customer360Account acc : accounts) {
                sb.append("- ").append(acc.getName()).append(" (").append(acc.getIndustry()).append(")\n");
            }
            sb.append("\n");
            used.add(accounts.size() + " Customer Accounts");
        }

        // 5. SEO Keywords
        List<SeoKeyword> keywords = seoKeywordRepository.findAllByTenantIdOrderByKeywordAsc(tenantId).stream().limit(12).toList();
        if (!keywords.isEmpty()) {
            String kwList = keywords.stream().map(SeoKeyword::getKeyword).collect(Collectors.joining(", "));
            sb.append("=== TOP TARGET KEYWORDS & TOPICS ===\n").append(kwList).append("\n\n");
            used.add(keywords.size() + " SEO Keywords");
        }

        // 6. Live Chatbot Monitoring Insights (Products & Visitor Demand)
        if (chatbotMonitoringService.isConfigured(tenantId)) {
            try {
                Map<String, Object> products = chatbotMonitoringService.getProducts(tenantId);
                if (products != null && !products.isEmpty()) {
                    sb.append("=== LIVE CHATBOT PRODUCT INTEREST & VISITOR DEMAND ===\n");
                    sb.append(truncate(products.toString(), 1500)).append("\n\n");
                    used.add("Live Chatbot Insights");
                }
            } catch (Exception e) {
                log.debug("Chatbot insights skipped during auto-context gather: {}", e.getMessage());
            }
        }

        if (sb.isEmpty()) {
            sb.append("=== COMPANY OVERVIEW ===\n")
                    .append("Oxygen to Innovation (O2i) delivers enterprise AI automation, intelligent document processing, ")
                    .append("digital operations orchestration, and automated customer outreach solutions.\n");
            used.add("Default Brand Profile");
        }

        String summary = used.isEmpty() ? "Platform Auto-Context" : String.join(" · ", used);
        return new AggregatedContext(suggestedTitle, targetAudience, truncate(sb.toString(), MAX_CONTEXT_CHARS), summary);
    }

    private String fetchWebPageText(String rawUrl) {
        try {
            URI uri = URI.create(rawUrl);
            String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase() : "";
            if (!"http".equals(scheme) && !"https".equals(scheme)) {
                return "";
            }
            String host = uri.getHost();
            if (host == null || host.isBlank()) return "";
            InetAddress addr = InetAddress.getByName(host);
            if (addr.isAnyLocalAddress() || addr.isLoopbackAddress() || addr.isSiteLocalAddress() || addr.isLinkLocalAddress()) {
                return "";
            }
            HttpRequest req = HttpRequest.newBuilder(uri)
                    .timeout(Duration.ofSeconds(12))
                    .header("User-Agent", "O2i-Agentic-AI-Bot/1.0")
                    .GET()
                    .build();
            HttpResponse<byte[]> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofByteArray());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300 && resp.body() != null) {
                String parsed = tika.parseToString(new ByteArrayInputStream(resp.body()));
                return parsed != null ? parsed.replaceAll("\\s+", " ").trim() : "";
            }
        } catch (Exception e) {
            log.warn("Website URL fetch skipped for {}: {}", rawUrl, e.getMessage());
        }
        return "";
    }

    private String derivePromptTitle(String notes, String fallback) {
        if (notes == null || notes.isBlank()) return fallback;
        // Prefer bold brand/title token like **AI-AGENTIC** if present near the top
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("\\*\\*([^*\\r\\n]{2,50})\\*\\*").matcher(notes);
        if (m.find()) {
            String candidate = m.group(1).replaceAll("[:：]$", "").trim();
            if (!candidate.equalsIgnoreCase("Scene & Character")
                    && !candidate.equalsIgnoreCase("Computer Display")
                    && !candidate.equalsIgnoreCase("Voice & Dialogue")
                    && !candidate.equalsIgnoreCase("Visual Style")) {
                return candidate + " Showcase";
            }
        }
        String firstLine = notes.lines()
                .map(l -> l.replace("**", "").replace("#", "").trim())
                .filter(l -> !l.isBlank())
                .findFirst()
                .orElse(fallback);
        return truncate(firstLine, 70);
    }

    private String stripExtension(String filename) {
        if (filename == null || filename.isBlank()) return "Marketing Brochure";
        int dot = filename.lastIndexOf('.');
        String base = dot > 0 ? filename.substring(0, dot) : filename;
        return base.replace('_', ' ').replace('-', ' ').trim();
    }

    private String truncate(String text, int max) {
        if (text == null) return "";
        String cleaned = text.trim();
        return cleaned.length() <= max ? cleaned : cleaned.substring(0, max);
    }
}
