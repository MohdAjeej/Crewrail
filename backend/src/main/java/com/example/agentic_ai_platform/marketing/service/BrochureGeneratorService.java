package com.example.agentic_ai_platform.marketing.service;

import com.example.agentic_ai_platform.documents.entity.Document;
import com.example.agentic_ai_platform.documents.entity.DocumentContent;
import com.example.agentic_ai_platform.documents.repository.DocumentContentRepository;
import com.example.agentic_ai_platform.documents.repository.DocumentRepository;
import com.example.agentic_ai_platform.marketing.serviceimpl.GroqContentGenerator;
import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDFont;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;

@Service
public class BrochureGeneratorService {

    private static final float PAGE_W = PDRectangle.A4.getWidth();   // 595.28
    private static final float PAGE_H = PDRectangle.A4.getHeight();  // 841.89
    private static final float MARGIN = 36f;
    private static final float CONTENT_W = PAGE_W - (2 * MARGIN);

    private final GroqContentGenerator groq;
    private final DocumentRepository documents;
    private final DocumentContentRepository contents;

    public BrochureGeneratorService(
            GroqContentGenerator groq,
            DocumentRepository documents,
            DocumentContentRepository contents) {
        this.groq = groq;
        this.documents = documents;
        this.contents = contents;
    }

    public record BrochureResult(UUID assetId, String filename, String title, int sizeBytes) {}

    public BrochureResult generateAndSave(
            UUID tenantId,
            String uploadedBy,
            AutoContextAggregatorService.AggregatedContext ctx,
            String folder,
            String tone,
            String brandColorHex) throws Exception {

        String systemPrompt = "You are a senior B2B creative director designing a crisp 2-page print brochure. "
                + "Strictly ground all copy in the provided company/product context; never invent fake prices, metrics, or unverified claims. "
                + "Return ONLY a valid JSON object with keys: "
                + "\"title\" (string, max 52 chars), "
                + "\"subtitle\" (string, max 95 chars), "
                + "\"tagline\" (string, max 34 chars), "
                + "\"executiveSummary\" (string, 2-3 crisp sentences, max 290 chars), "
                + "\"highlights\" (array of 3 objects with \"metric\" max 15 chars and \"label\" max 38 chars), "
                + "\"sections\" (array of exactly 4 objects with \"heading\" max 36 chars, \"description\" 1-2 short sentences max 130 chars, and \"bullets\" array of 3 short points max 44 chars each), "
                + "\"workflowSteps\" (array of 4 objects with \"stepTitle\" max 22 chars and \"stepDesc\" max 65 chars), "
                + "\"whyChooseUs\" (array of 4 crisp points max 50 chars each), "
                + "\"ctaHeadline\" (string, max 52 chars), "
                + "\"ctaSubtext\" (string, max 100 chars), "
                + "\"ctaButton\" (string, max 22 chars).";

        String userPrompt = "Target Audience: " + ctx.targetAudience() + "\n"
                + "Tone: " + (tone != null && !tone.isBlank() ? tone : "EXECUTIVE") + "\n"
                + "Suggested Title: " + ctx.suggestedTitle() + "\n\n"
                + "AUTOMATICALLY GATHERED CONTEXT:\n<<<\n" + ctx.contextText() + "\n>>>";

        JsonNode plan = groq.generateStructuredJson(systemPrompt, userPrompt);
        Color accent = parseHexColor(brandColorHex, new Color(37, 99, 235));
        byte[] pdfBytes = renderEditorialPdf(plan, accent, ctx.targetAudience(), ctx.sourcesSummary());

        String title = cleanText(plan.path("title").asText(ctx.suggestedTitle()));
        if (title.isBlank()) title = "Enterprise Brochure";
        String safeSlug = title.replaceAll("[^a-zA-Z0-9\\-_ ]", "").trim().replaceAll("\\s+", "_");
        if (safeSlug.isBlank()) safeSlug = "Auto_Brochure";
        if (safeSlug.length() > 60) safeSlug = safeSlug.substring(0, 60);
        String filename = safeSlug + "_Brochure.pdf";
        String safeFolder = (folder != null && !folder.isBlank()) ? folder.trim().replaceAll("[\\\\/]", "_") : "AI Generated";

        String hash = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(pdfBytes));
        Document doc = documents.save(new Document(
                UUID.randomUUID(),
                tenantId,
                filename,
                "application/pdf",
                pdfBytes.length,
                "MARKETING_ASSET",
                safeFolder + "/BROCHURE",
                uploadedBy != null && !uploadedBy.isBlank() ? uploadedBy : "auto-studio",
                hash,
                ctx.contextText(),
                Map.of("title", title, "sources", ctx.sourcesSummary()),
                Map.of(),
                BigDecimal.valueOf(98),
                "STORED",
                null
        ));
        contents.save(new DocumentContent(doc.getId(), pdfBytes));
        return new BrochureResult(doc.getId(), filename, title, pdfBytes.length);
    }

    private byte[] renderEditorialPdf(JsonNode plan, Color primary, String audience, String sourcesSummary) throws IOException {
        try (PDDocument pdf = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDFont fontBold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
            PDFont fontReg = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            PDFont fontItalic = new PDType1Font(Standard14Fonts.FontName.HELVETICA_OBLIQUE);

            // Crisp flat editorial palette (NO gradients)
            Color indigo = shiftColor(primary, new Color(79, 70, 229));
            Color teal = new Color(13, 148, 136);
            Color amber = new Color(217, 119, 6);
            Color navy = new Color(15, 23, 42);
            Color charcoal = new Color(30, 41, 59);
            Color slateText = new Color(71, 85, 105);
            Color mutedText = new Color(100, 116, 139);
            Color hairline = new Color(226, 232, 240);
            Color softGray = new Color(248, 250, 252);

            Color[] accents = { primary, indigo, teal, amber };
            Color[] tints = {
                    mixColors(primary, Color.WHITE, 0.92f),
                    mixColors(indigo, Color.WHITE, 0.92f),
                    new Color(240, 253, 250),
                    new Color(255, 251, 235)
            };

            String title = cleanText(plan.path("title").asText("Enterprise Solutions Brochure"));
            String subtitle = cleanText(plan.path("subtitle").asText(""));
            String tagline = cleanText(plan.path("tagline").asText("SOLUTIONS BRIEF")).toUpperCase();
            String summary = cleanText(plan.path("executiveSummary").asText(""));

            // ================================================================
            // PAGE 1: SPLIT EDITORIAL COVER + OVERVIEW SIDEBAR + 2x2 GRID
            // ================================================================
            PDPage p1 = new PDPage(PDRectangle.A4);
            pdf.addPage(p1);
            try (PDPageContentStream cs = new PDPageContentStream(pdf, p1)) {
                fillRect(cs, 0, 0, PAGE_W, PAGE_H, Color.WHITE);

                // Top crisp 4-color editorial trim bar
                float trimW = PAGE_W / 4f;
                fillRect(cs, 0, PAGE_H - 6f, trimW, 6f, primary);
                fillRect(cs, trimW, PAGE_H - 6f, trimW, 6f, indigo);
                fillRect(cs, trimW * 2, PAGE_H - 6f, trimW, 6f, teal);
                fillRect(cs, trimW * 3, PAGE_H - 6f, trimW + 2f, 6f, amber);

                // Split Hero Section (Left: White Typography | Right: Solid Navy Geometric Panel)
                float heroH = 215f;
                float heroY = PAGE_H - 6f - heroH;
                float leftHeroW = CONTENT_W * 0.61f;
                float rightHeroX = MARGIN + leftHeroW + 14f;
                float rightHeroW = PAGE_W - rightHeroX;

                // Right geometric dark showcase block (bleeds to right edge)
                fillRect(cs, rightHeroX, heroY, rightHeroW, heroH, navy);
                fillRect(cs, rightHeroX, heroY, 5f, heroH, primary);
                // Crisp flat geometric architectural blocks inside dark panel
                fillRect(cs, rightHeroX + 26f, heroY + heroH - 52f, 44f, 6f, teal);
                fillRoundedRect(cs, rightHeroX + 24f, heroY + 96f, rightHeroW - 48f, 48f, 6f, charcoal);
                fillRect(cs, rightHeroX + 24f, heroY + 96f, 4f, 48f, primary);
                drawText(cs, fontBold, 8f, rightHeroX + 36f, heroY + 128f, new Color(148, 163, 184), "DESIGNED FOR");
                List<String> audLines = wrapText(cleanText(audience), fontBold, 10.5f, rightHeroW - 68f);
                float ay = heroY + 112f;
                for (int i = 0; i < Math.min(2, audLines.size()); i++) {
                    drawText(cs, fontBold, 10.5f, rightHeroX + 36f, ay, Color.WHITE, audLines.get(i));
                    ay -= 13f;
                }

                // 3 crisp mini color blocks at bottom-right of dark panel
                float sqX = rightHeroX + 24f;
                float sqY = heroY + 26f;
                float sqW = (rightHeroW - 60f) / 3f;
                fillRoundedRect(cs, sqX, sqY, sqW, 48f, 5f, primary);
                drawText(cs, fontBold, 13f, sqX + 10f, sqY + 26f, Color.WHITE, "AI");
                drawText(cs, fontReg, 7.5f, sqX + 10f, sqY + 11f, new Color(219, 234, 254), "DRIVEN");

                fillRoundedRect(cs, sqX + sqW + 6f, sqY, sqW, 48f, 5f, indigo);
                drawText(cs, fontBold, 13f, sqX + sqW + 16f, sqY + 26f, Color.WHITE, "24/7");
                drawText(cs, fontReg, 7.5f, sqX + sqW + 16f, sqY + 11f, new Color(224, 231, 255), "ACTIVE");

                fillRoundedRect(cs, sqX + (sqW + 6f) * 2, sqY, sqW, 48f, 5f, teal);
                drawText(cs, fontBold, 13f, sqX + (sqW + 6f) * 2 + 10f, sqY + 26f, Color.WHITE, "PRO");
                drawText(cs, fontReg, 7.5f, sqX + (sqW + 6f) * 2 + 10f, sqY + 11f, new Color(204, 251, 241), "GRADE");

                // Left Hero Typography
                drawText(cs, fontBold, 8.5f, MARGIN, PAGE_H - 36f, primary, "OXYGEN TO INNOVATION · ENTERPRISE SUITE");
                float pillW = Math.min(leftHeroW, (fontBold.getStringWidth(tagline) / 1000f * 8f) + 20f);
                fillRoundedRect(cs, MARGIN, PAGE_H - 64f, pillW, 18f, 4f, tints[0]);
                strokeRoundedRect(cs, MARGIN, PAGE_H - 64f, pillW, 18f, 4f, primary, 0.7f);
                drawText(cs, fontBold, 8f, MARGIN + 10f, PAGE_H - 58f, primary, tagline);

                List<String> titleLines = wrapText(title, fontBold, 23f, leftHeroW - 8f);
                float ty = PAGE_H - 96f;
                for (int i = 0; i < Math.min(3, titleLines.size()); i++) {
                    drawText(cs, fontBold, 23f, MARGIN, ty, navy, titleLines.get(i));
                    ty -= 27f;
                }

                if (!subtitle.isBlank()) {
                    List<String> subLines = wrapText(subtitle, fontReg, 10.5f, leftHeroW - 8f);
                    float sy = Math.min(ty - 2f, heroY + 46f);
                    for (int i = 0; i < Math.min(3, subLines.size()); i++) {
                        if (sy > heroY + 10f) {
                            drawText(cs, fontReg, 10.5f, MARGIN, sy, slateText, subLines.get(i));
                            sy -= 14f;
                        }
                    }
                }

                strokeLine(cs, MARGIN, heroY, rightHeroX - 10f, heroY, hairline);

                // ── IMPACT METRICS STRIP (3 CRISP SOLID CARDS) ──
                float y = heroY - 16f;
                JsonNode highlights = plan.path("highlights");
                if (highlights.isArray() && !highlights.isEmpty()) {
                    int hCount = Math.min(3, highlights.size());
                    float hCardH = 66f;
                    float hGap = 12f;
                    float hCardW = (CONTENT_W - hGap * (hCount - 1)) / hCount;
                    float hY = y - hCardH;
                    for (int i = 0; i < hCount; i++) {
                        JsonNode h = highlights.get(i);
                        Color cAcc = accents[i % accents.length];
                        Color cTint = tints[i % tints.length];
                        float cx = MARGIN + i * (hCardW + hGap);

                        fillRoundedRect(cs, cx, hY, hCardW, hCardH, 6f, softGray);
                        strokeRoundedRect(cs, cx, hY, hCardW, hCardH, 6f, hairline, 0.9f);
                        fillRect(cs, cx, hY + hCardH - 4f, hCardW, 4f, cAcc);

                        // Crisp geometric icon square on right
                        fillRoundedRect(cs, cx + hCardW - 28f, hY + hCardH - 30f, 18f, 18f, 4f, cTint);
                        fillCircle(cs, cx + hCardW - 19f, hY + hCardH - 21f, 4f, cAcc);

                        String metric = cleanText(h.path("metric").asText("Impact"));
                        List<String> mLines = wrapText(metric, fontBold, 13f, hCardW - 42f);
                        drawText(cs, fontBold, 13f, cx + 12f, hY + hCardH - 25f, cAcc, mLines.isEmpty() ? metric : mLines.getFirst());

                        String label = cleanText(h.path("label").asText(""));
                        List<String> lLines = wrapText(label, fontReg, 8.8f, hCardW - 22f);
                        float ly = hY + hCardH - 42f;
                        for (int li = 0; li < Math.min(2, lLines.size()); li++) {
                            drawText(cs, fontReg, 8.8f, cx + 12f, ly, slateText, lLines.get(li));
                            ly -= 11f;
                        }
                    }
                    y = hY - 18f;
                }

                // ── EXECUTIVE SUMMARY BAND ──
                if (!summary.isBlank()) {
                    List<String> sumLines = wrapText(summary, fontReg, 10f, CONTENT_W - 34f);
                    float sumH = 30f + Math.min(4, sumLines.size()) * 14f;
                    float sumY = y - sumH;
                    fillRoundedRect(cs, MARGIN, sumY, CONTENT_W, sumH, 6f, tints[0]);
                    fillRect(cs, MARGIN, sumY + 6f, 4f, sumH - 12f, primary);
                    drawText(cs, fontBold, 8.5f, MARGIN + 16f, y - 16f, primary, "EXECUTIVE BRIEF");
                    float sly = y - 31f;
                    for (int i = 0; i < Math.min(4, sumLines.size()); i++) {
                        drawText(cs, fontReg, 10f, MARGIN + 16f, sly, charcoal, sumLines.get(i));
                        sly -= 14f;
                    }
                    y = sumY - 18f;
                }

                // ── 2x2 MAGAZINE CAPABILITIES GRID ──
                drawText(cs, fontBold, 11f, MARGIN, y, navy, "CORE SOLUTIONS & CAPABILITIES");
                fillRect(cs, MARGIN, y - 5f, 44f, 2.5f, primary);
                fillRect(cs, MARGIN + 48f, y - 5f, 24f, 2.5f, teal);
                y -= 16f;

                JsonNode sections = plan.path("sections");
                if (sections.isArray() && !sections.isEmpty()) {
                    int sCount = Math.min(4, sections.size());
                    float gGap = 12f;
                    float colW = (CONTENT_W - gGap) / 2f;
                    float availableH = y - 48f;
                    int rows = (sCount + 1) / 2;
                    float cardH = Math.min(182f, Math.max(135f, (availableH - (rows - 1) * 12f) / rows));

                    for (int i = 0; i < sCount; i++) {
                        JsonNode sec = sections.get(i);
                        int row = i / 2;
                        int col = i % 2;
                        float cx = MARGIN + col * (colW + gGap);
                        float cy = y - cardH - row * (cardH + 12f);
                        Color sAcc = accents[i % accents.length];
                        Color sTint = tints[i % tints.length];

                        fillRoundedRect(cs, cx, cy, colW, cardH, 7f, Color.WHITE);
                        strokeRoundedRect(cs, cx, cy, colW, cardH, 7f, hairline, 1f);
                        // Crisp tinted top header inside card
                        fillRoundedRect(cs, cx, cy + cardH - 36f, colW, 36f, 7f, sTint);
                        fillRect(cs, cx, cy + cardH - 36f, colW, 8f, sTint);
                        fillRect(cs, cx, cy + cardH - 3.5f, colW, 3.5f, sAcc);

                        // Number pill
                        fillRoundedRect(cs, cx + 12f, cy + cardH - 27f, 24f, 17f, 4f, sAcc);
                        drawText(cs, fontBold, 8.5f, cx + 18.5f, cy + cardH - 21.5f, Color.WHITE, String.format("%02d", i + 1));

                        String head = cleanText(sec.path("heading").asText("Capability"));
                        List<String> hLines = wrapText(head, fontBold, 10.8f, colW - 50f);
                        drawText(cs, fontBold, 10.8f, cx + 43f, cy + cardH - 22f, navy, hLines.isEmpty() ? head : hLines.getFirst());

                        float innerY = cy + cardH - 50f;
                        String desc = cleanText(sec.path("description").asText(""));
                        List<String> dLines = wrapText(desc, fontReg, 9f, colW - 24f);
                        for (int di = 0; di < Math.min(3, dLines.size()); di++) {
                            drawText(cs, fontReg, 9f, cx + 12f, innerY, slateText, dLines.get(di));
                            innerY -= 12f;
                        }
                        innerY -= 5f;

                        JsonNode bullets = sec.path("bullets");
                        if (bullets.isArray()) {
                            for (int bi = 0; bi < Math.min(3, bullets.size()); bi++) {
                                String bt = cleanText(bullets.get(bi).asText(""));
                                if (bt.isBlank() || innerY < cy + 12f) continue;
                                List<String> bLines = wrapText(bt, fontReg, 8.8f, colW - 34f);
                                fillRect(cs, cx + 13f, innerY + 1.5f, 4.5f, 4.5f, sAcc);
                                for (int li = 0; li < Math.min(2, bLines.size()); li++) {
                                    if (innerY >= cy + 10f) {
                                        drawText(cs, fontReg, 8.8f, cx + 23f, innerY, charcoal, bLines.get(li));
                                        innerY -= 11.5f;
                                    }
                                }
                                innerY -= 2f;
                            }
                        }
                    }
                }

                drawPageFooter(cs, fontBold, fontReg, primary, 1, 2);
            }

            // ================================================================
            // PAGE 2: 4-STEP PROCESS FLOW + WHY CHOOSE US + SOLID CTA BANNER
            // ================================================================
            PDPage p2 = new PDPage(PDRectangle.A4);
            pdf.addPage(p2);
            try (PDPageContentStream cs = new PDPageContentStream(pdf, p2)) {
                fillRect(cs, 0, 0, PAGE_W, PAGE_H, Color.WHITE);

                // Top crisp 2-tone bar
                fillRect(cs, 0, PAGE_H - 6f, PAGE_W / 2f, 6f, primary);
                fillRect(cs, PAGE_W / 2f, PAGE_H - 6f, PAGE_W / 2f, 6f, teal);

                String hdrTitle = title.length() > 54 ? title.substring(0, 51) + "..." : title;
                drawText(cs, fontBold, 8.5f, MARGIN, PAGE_H - 28f, mutedText, hdrTitle.toUpperCase());
                drawText(cs, fontBold, 8.5f, PAGE_W - MARGIN - 115f, PAGE_H - 28f, primary, "DEPLOYMENT & VALUE");
                strokeLine(cs, MARGIN, PAGE_H - 36f, PAGE_W - MARGIN, PAGE_H - 36f, hairline);

                float y = PAGE_H - 64f;

                // ── 4-STEP HORIZONTAL IMPLEMENTATION FLOW ──
                drawText(cs, fontBold, 12f, MARGIN, y, navy, "HOW IT WORKS — END-TO-END WORKFLOW");
                fillRect(cs, MARGIN, y - 5f, 52f, 2.5f, primary);
                fillRect(cs, MARGIN + 56f, y - 5f, 26f, 2.5f, teal);
                y -= 24f;

                JsonNode steps = plan.path("workflowSteps");
                if (!steps.isArray() || steps.isEmpty()) {
                    // Graceful default workflow summary if AI omits workflowSteps
                    steps = null;
                }
                int stepCount = steps != null ? Math.min(4, steps.size()) : 4;
                float sGap = 10f;
                float sW = (CONTENT_W - sGap * (stepCount - 1)) / stepCount;
                float sH = 122f;
                float sY = y - sH;

                String[] fallbackTitles = {"Discovery & Sync", "AI Processing", "Quality Control", "Scale & Impact"};
                String[] fallbackDescs = {
                        "Connect existing enterprise data & documents.",
                        "Automated intelligence extracts key insights.",
                        "Policy rules & human-in-the-loop verification.",
                        "Real-time analytics and continuous optimization."
                };

                for (int i = 0; i < stepCount; i++) {
                    Color stAcc = accents[i % accents.length];
                    Color stTint = tints[i % tints.length];
                    float sx = MARGIN + i * (sW + sGap);

                    fillRoundedRect(cs, sx, sY, sW, sH, 7f, stTint);
                    strokeRoundedRect(cs, sx, sY, sW, sH, 7f, mixColors(stAcc, Color.WHITE, 0.55f), 0.9f);
                    fillRect(cs, sx, sY + sH - 4f, sW, 4f, stAcc);

                    fillRoundedRect(cs, sx + 10f, sY + sH - 30f, 36f, 17f, 4f, stAcc);
                    drawText(cs, fontBold, 8f, sx + 15f, sY + sH - 24.5f, Color.WHITE, "STEP " + (i + 1));

                    String sTitle = steps != null
                            ? cleanText(steps.get(i).path("stepTitle").asText(fallbackTitles[i]))
                            : fallbackTitles[i];
                    String sDesc = steps != null
                            ? cleanText(steps.get(i).path("stepDesc").asText(fallbackDescs[i]))
                            : fallbackDescs[i];

                    List<String> stLines = wrapText(sTitle, fontBold, 10f, sW - 20f);
                    float sty = sY + sH - 49f;
                    for (int li = 0; li < Math.min(2, stLines.size()); li++) {
                        drawText(cs, fontBold, 10f, sx + 10f, sty, navy, stLines.get(li));
                        sty -= 13f;
                    }
                    List<String> sdLines = wrapText(sDesc, fontReg, 8.6f, sW - 20f);
                    float sdy = sty - 4f;
                    for (int li = 0; li < Math.min(4, sdLines.size()); li++) {
                        if (sdy > sY + 10f) {
                            drawText(cs, fontReg, 8.6f, sx + 10f, sdy, slateText, sdLines.get(li));
                            sdy -= 11.5f;
                        }
                    }

                    // Connector triangle between steps
                    if (i < stepCount - 1) {
                        float ax = sx + sW + 2f;
                        float ay = sY + sH / 2f;
                        fillRect(cs, ax, ay - 1.5f, 6f, 3f, mutedText);
                    }
                }

                y = sY - 28f;

                // ── WHY ORGANIZATIONS CHOOSE US (2x2 FEATURE CARDS) ──
                drawText(cs, fontBold, 12f, MARGIN, y, navy, "KEY BUSINESS ADVANTAGES");
                fillRect(cs, MARGIN, y - 5f, 52f, 2.5f, indigo);
                fillRect(cs, MARGIN + 56f, y - 5f, 26f, 2.5f, amber);
                y -= 20f;

                JsonNode whyNode = plan.path("whyChooseUs");
                int wCount = (whyNode.isArray() && !whyNode.isEmpty()) ? Math.min(4, whyNode.size()) : 0;
                if (wCount > 0) {
                    float wGap = 12f;
                    float wColW = (CONTENT_W - wGap) / 2f;
                    float wCardH = 54f;
                    for (int i = 0; i < wCount; i++) {
                        int row = i / 2;
                        int col = i % 2;
                        float wx = MARGIN + col * (wColW + wGap);
                        float wy = y - wCardH - row * (wCardH + 10f);
                        Color wAcc = accents[i % accents.length];

                        fillRoundedRect(cs, wx, wy, wColW, wCardH, 6f, softGray);
                        strokeRoundedRect(cs, wx, wy, wColW, wCardH, 6f, hairline, 0.9f);
                        fillRect(cs, wx, wy + 8f, 4f, wCardH - 16f, wAcc);

                        // Vector checkmark badge
                        fillRoundedRect(cs, wx + 14f, wy + wCardH / 2f - 9f, 18f, 18f, 4f, wAcc);
                        strokeLine(cs, wx + 18.5f, wy + wCardH / 2f, wx + 22f, wy + wCardH / 2f - 3.5f, Color.WHITE);
                        strokeLine(cs, wx + 22f, wy + wCardH / 2f - 3.5f, wx + 27.5f, wy + wCardH / 2f + 4f, Color.WHITE);

                        String wt = cleanText(whyNode.get(i).asText(""));
                        List<String> wLines = wrapText(wt, fontBold, 9.5f, wColW - 50f);
                        float wty = wLines.size() > 1 ? wy + 31f : wy + 24f;
                        for (int li = 0; li < Math.min(2, wLines.size()); li++) {
                            drawText(cs, fontBold, 9.5f, wx + 41f, wty, charcoal, wLines.get(li));
                            wty -= 12.5f;
                        }
                    }
                    int wRows = (wCount + 1) / 2;
                    y -= wRows * (wCardH + 10f) + 22f;
                }

                // ── ENTERPRISE READINESS COMPARISON STRIP ──
                float tblH = 128f;
                float tblY = y - tblH;
                if (tblY > 175f) {
                    fillRoundedRect(cs, MARGIN, tblY, CONTENT_W, tblH, 7f, Color.WHITE);
                    strokeRoundedRect(cs, MARGIN, tblY, CONTENT_W, tblH, 7f, hairline, 1f);
                    // Solid navy header row
                    fillRoundedRect(cs, MARGIN, tblY + tblH - 28f, CONTENT_W, 28f, 7f, navy);
                    fillRect(cs, MARGIN, tblY + tblH - 28f, CONTENT_W, 8f, navy);
                    drawText(cs, fontBold, 9f, MARGIN + 14f, tblY + tblH - 18f, Color.WHITE, "CAPABILITY PILLAR");
                    drawText(cs, fontBold, 9f, MARGIN + 215f, tblY + tblH - 18f, Color.WHITE, "DELIVERY STANDARD");
                    drawText(cs, fontBold, 9f, MARGIN + 410f, tblY + tblH - 18f, Color.WHITE, "STATUS");

                    String[][] rows = {
                            {"Security & Isolation", "Tenant-isolated & role-governed", "ENTERPRISE READY"},
                            {"Data Grounding", "Strictly sourced from verified docs", "ZERO HALLUCINATION"},
                            {"Deployment Speed", "Rapid onboarding & live automation", "PRODUCTION"}
                    };
                    float rY = tblY + tblH - 54f;
                    for (int r = 0; r < rows.length; r++) {
                        if (r % 2 == 1) {
                            fillRect(cs, MARGIN + 1f, rY - 6f, CONTENT_W - 2f, 28f, softGray);
                        }
                        drawText(cs, fontBold, 9.2f, MARGIN + 14f, rY + 4f, navy, rows[r][0]);
                        drawText(cs, fontReg, 9.2f, MARGIN + 215f, rY + 4f, slateText, rows[r][1]);
                        fillRoundedRect(cs, MARGIN + 408f, rY - 1f, 102f, 16f, 4f, tints[r % tints.length]);
                        drawText(cs, fontBold, 7.5f, MARGIN + 416f, rY + 4f, accents[r % accents.length], rows[r][2]);
                        rY -= 31f;
                    }
                }

                // ── SOLID DARK CTA BANNER AT BOTTOM OF PAGE 2 ──
                String ctaHead = cleanText(plan.path("ctaHeadline").asText("Ready to Transform Your Operations?"));
                String ctaSub = cleanText(plan.path("ctaSubtext").asText("Connect with our team for a tailored walkthrough."));
                String ctaBtn = cleanText(plan.path("ctaButton").asText("Schedule a Briefing"));
                float ctaH = 104f;
                float ctaY = 56f;

                fillRoundedRect(cs, MARGIN, ctaY, CONTENT_W, ctaH, 8f, navy);
                fillRect(cs, MARGIN, ctaY + 12f, 5f, ctaH - 24f, teal);
                // Crisp geometric accent squares top-right
                fillRect(cs, MARGIN + CONTENT_W - 44f, ctaY + ctaH - 12f, 18f, 4f, primary);
                fillRect(cs, MARGIN + CONTENT_W - 22f, ctaY + ctaH - 12f, 10f, 4f, teal);

                drawText(cs, fontBold, 14.5f, MARGIN + 20f, ctaY + ctaH - 30f, Color.WHITE, ctaHead);
                List<String> ctaLines = wrapText(ctaSub, fontReg, 9.8f, CONTENT_W - 195f);
                float cty = ctaY + ctaH - 50f;
                for (int i = 0; i < Math.min(2, ctaLines.size()); i++) {
                    drawText(cs, fontReg, 9.8f, MARGIN + 20f, cty, new Color(203, 213, 225), ctaLines.get(i));
                    cty -= 13.5f;
                }

                // Crisp solid CTA button pill
                float btnW = Math.min(156f, Math.max(115f, (fontBold.getStringWidth(ctaBtn) / 1000f * 9.5f) + 28f));
                float btnX = MARGIN + CONTENT_W - btnW - 20f;
                float btnY = ctaY + 38f;
                fillRoundedRect(cs, btnX, btnY, btnW, 30f, 5f, teal);
                float txtW = fontBold.getStringWidth(ctaBtn) / 1000f * 9.5f;
                drawText(cs, fontBold, 9.5f, btnX + (btnW - txtW) / 2f, btnY + 11.5f, Color.WHITE, ctaBtn);

                if (sourcesSummary != null && !sourcesSummary.isBlank()) {
                    String grounded = cleanText("Sources: " + sourcesSummary);
                    if (grounded.length() > 96) grounded = grounded.substring(0, 93) + "...";
                    drawText(cs, fontItalic, 7.5f, MARGIN + 20f, ctaY + 12f, new Color(148, 163, 184), grounded);
                }

                drawPageFooter(cs, fontBold, fontReg, primary, 2, 2);
            }

            pdf.save(out);
            return out.toByteArray();
        }
    }

    private static void drawPageFooter(PDPageContentStream cs, PDFont fontBold, PDFont fontReg, Color primary, int pageNum, int totalPages) throws IOException {
        strokeLine(cs, MARGIN, 36f, PAGE_W - MARGIN, 36f, new Color(226, 232, 240));
        fillRoundedRect(cs, MARGIN, 15f, 64f, 15f, 4f, mixColors(primary, Color.WHITE, 0.88f));
        drawText(cs, fontBold, 7.5f, MARGIN + 9f, 20f, primary, "PAGE " + pageNum + " / " + totalPages);
        drawText(cs, fontReg, 8f, PAGE_W - MARGIN - 138f, 20f, new Color(100, 116, 139), "Oxygen to Innovation · Enterprise AI");
    }

    private static void fillCircle(PDPageContentStream cs, float cx, float cy, float r, Color c) throws IOException {
        cs.setNonStrokingColor(c);
        float k = 0.5522847498f * r;
        cs.moveTo(cx + r, cy);
        cs.curveTo(cx + r, cy + k, cx + k, cy + r, cx, cy + r);
        cs.curveTo(cx - k, cy + r, cx - r, cy + k, cx - r, cy);
        cs.curveTo(cx - r, cy - k, cx - k, cy - r, cx, cy - r);
        cs.curveTo(cx + k, cy - r, cx + r, cy - k, cx + r, cy);
        cs.closePath();
        cs.fill();
    }

    private static void fillRoundedRect(PDPageContentStream cs, float x, float y, float w, float h, float r, Color c) throws IOException {
        cs.setNonStrokingColor(c);
        appendRoundedRectPath(cs, x, y, w, h, Math.min(r, Math.min(w, h) / 2f));
        cs.fill();
    }

    private static void strokeRoundedRect(PDPageContentStream cs, float x, float y, float w, float h, float r, Color c, float lineW) throws IOException {
        cs.setStrokingColor(c);
        cs.setLineWidth(lineW);
        appendRoundedRectPath(cs, x, y, w, h, Math.min(r, Math.min(w, h) / 2f));
        cs.stroke();
    }

    private static void appendRoundedRectPath(PDPageContentStream cs, float x, float y, float w, float h, float r) throws IOException {
        float k = 0.5522847498f * r;
        cs.moveTo(x + r, y);
        cs.lineTo(x + w - r, y);
        cs.curveTo(x + w - r + k, y, x + w, y + r - k, x + w, y + r);
        cs.lineTo(x + w, y + h - r);
        cs.curveTo(x + w, y + h - r + k, x + w - r + k, y + h, x + w - r, y + h);
        cs.lineTo(x + r, y + h);
        cs.curveTo(x + r - k, y + h, x, y + h - r + k, x, y + h - r);
        cs.lineTo(x, y + r);
        cs.curveTo(x, y + r - k, x + r - k, y, x + r, y);
        cs.closePath();
    }

    private static void fillRect(PDPageContentStream cs, float x, float y, float w, float h, Color c) throws IOException {
        cs.setNonStrokingColor(c);
        cs.addRect(x, y, w, h);
        cs.fill();
    }

    private static void strokeLine(PDPageContentStream cs, float x1, float y1, float x2, float y2, Color c) throws IOException {
        cs.setStrokingColor(c);
        cs.setLineWidth(1.1f);
        cs.moveTo(x1, y1);
        cs.lineTo(x2, y2);
        cs.stroke();
    }

    private static void drawText(PDPageContentStream cs, PDFont font, float size, float x, float y, Color color, String text) throws IOException {
        cs.beginText();
        cs.setFont(font, size);
        cs.setNonStrokingColor(color);
        cs.newLineAtOffset(x, y);
        cs.showText(cleanText(text));
        cs.endText();
    }

    private static List<String> wrapText(String text, PDFont font, float fontSize, float maxWidth) throws IOException {
        List<String> lines = new ArrayList<>();
        String cleaned = cleanText(text);
        if (cleaned.isEmpty()) return lines;

        StringBuilder current = new StringBuilder();
        for (String word : cleaned.split("\\s+")) {
            String candidate = current.isEmpty() ? word : current + " " + word;
            float width = font.getStringWidth(candidate) / 1000f * fontSize;
            if (width > maxWidth && !current.isEmpty()) {
                lines.add(current.toString());
                current = new StringBuilder(word);
            } else {
                current = new StringBuilder(candidate);
            }
        }
        if (!current.isEmpty()) lines.add(current.toString());
        return lines;
    }

    private static String cleanText(String input) {
        if (input == null) return "";
        String normalized = input
                .replace('\u2018', '\'').replace('\u2019', '\'')
                .replace('\u201C', '"').replace('\u201D', '"')
                .replace('\u2013', '-').replace('\u2014', '-')
                .replace('\u2022', '-').replace('\u00A0', ' ')
                .replaceAll("[\\r\\n\\t]+", " ");
        StringBuilder sb = new StringBuilder(normalized.length());
        for (int i = 0; i < normalized.length(); i++) {
            char ch = normalized.charAt(i);
            if (ch >= 32 && ch <= 255) {
                sb.append(ch);
            }
        }
        return sb.toString().replaceAll("\\s+", " ").trim();
    }

    private static Color mixColors(Color a, Color b, float weightB) {
        float weightA = 1f - weightB;
        int r = Math.max(0, Math.min(255, Math.round(a.getRed() * weightA + b.getRed() * weightB)));
        int g = Math.max(0, Math.min(255, Math.round(a.getGreen() * weightA + b.getGreen() * weightB)));
        int bl = Math.max(0, Math.min(255, Math.round(a.getBlue() * weightA + b.getBlue() * weightB)));
        return new Color(r, g, bl);
    }

    private static Color shiftColor(Color primary, Color fallback) {
        if (Math.abs(primary.getRed() - fallback.getRed()) + Math.abs(primary.getGreen() - fallback.getGreen()) < 60) {
            return new Color(13, 148, 136);
        }
        return fallback;
    }

    private static Color parseHexColor(String hex, Color fallback) {
        try {
            if (hex != null && hex.matches("^#[0-9a-fA-F]{6}$")) {
                return Color.decode(hex);
            }
        } catch (Exception ignored) {}
        return fallback;
    }
}
