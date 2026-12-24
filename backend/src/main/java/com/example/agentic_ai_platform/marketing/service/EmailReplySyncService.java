package com.example.agentic_ai_platform.marketing.service;

import com.example.agentic_ai_platform.marketing.entity.MarketingCampaignReply;
import com.example.agentic_ai_platform.marketing.entity.MarketingContact;
import com.example.agentic_ai_platform.marketing.entity.MarketingCampaignEvent;
import com.example.agentic_ai_platform.marketing.entity.MarketingProposal;
import com.example.agentic_ai_platform.marketing.repository.MarketingCampaignEventRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingCampaignReplyRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingContactRepository;
import com.example.agentic_ai_platform.marketing.repository.MarketingProposalRepository;
import jakarta.mail.Address;
import jakarta.mail.FetchProfile;
import jakarta.mail.Folder;
import jakarta.mail.Message;
import jakarta.mail.Multipart;
import jakarta.mail.Part;
import jakarta.mail.Session;
import jakarta.mail.Store;
import jakarta.mail.internet.InternetAddress;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Properties;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantLock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class EmailReplySyncService {
    private static final Logger log = LoggerFactory.getLogger(EmailReplySyncService.class);

    private final MarketingCampaignReplyRepository replyRepository;
    private final MarketingContactRepository contactRepository;
    private final MarketingCampaignEventRepository eventRepository;
    private final MarketingProposalRepository proposalRepository;
    private final TenantMailService tenantMailService;
    private final ConcurrentHashMap<UUID, Instant> lastSyncByTenant = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<UUID, ReentrantLock> tenantLocks = new ConcurrentHashMap<>();

    public EmailReplySyncService(MarketingCampaignReplyRepository replyRepository,
                                 MarketingContactRepository contactRepository,
                                 MarketingCampaignEventRepository eventRepository,
                                 MarketingProposalRepository proposalRepository,
                                 TenantMailService tenantMailService) {
        this.replyRepository = replyRepository;
        this.contactRepository = contactRepository;
        this.eventRepository = eventRepository;
        this.proposalRepository = proposalRepository;
        this.tenantMailService = tenantMailService;
    }

    public void syncRepliesIfStale(UUID tenantId, long minIntervalSeconds) {
        Instant last = lastSyncByTenant.get(tenantId);
        if (last != null && Instant.now().minusSeconds(minIntervalSeconds).isBefore(last)) {
            return;
        }
        ReentrantLock lock = tenantLocks.computeIfAbsent(tenantId, k -> new ReentrantLock());
        if (!lock.tryLock()) {
            return; // another thread is already syncing this tenant
        }
        try {
            Instant recheck = lastSyncByTenant.get(tenantId);
            if (recheck != null && Instant.now().minusSeconds(minIntervalSeconds).isBefore(recheck)) {
                return;
            }
            syncReplies(tenantId);
        } finally {
            lock.unlock();
        }
    }

    public Map<String, Object> syncReplies(UUID tenantId) {
        ReentrantLock lock = tenantLocks.computeIfAbsent(tenantId, k -> new ReentrantLock());
        lock.lock();
        try {
            return doSyncReplies(tenantId);
        } finally {
            lock.unlock();
        }
    }

    private Map<String, Object> doSyncReplies(UUID tenantId) {
        lastSyncByTenant.put(tenantId, Instant.now());
        Map<String, Object> result = new HashMap<>();
        TenantMailService.ResolvedImapContext imap = tenantMailService.resolveImapContext(tenantId);
        if (!imap.enabled() || imap.host().isBlank() || imap.username().isBlank() || imap.password().isBlank()) {
            result.put("status", "DISABLED");
            result.put("message", "IMAP sync is not configured for this workspace");
            result.put("newReplies", 0);
            result.put("totalReplies", replyRepository.countByTenantId(tenantId));
            return result;
        }

        int newRepliesCount = 0;

        // Clean up any previously imported bounce/failed-delivery messages and backfill OPEN events
        try {
            List<MarketingCampaignReply> existingReplies = replyRepository.findAllByTenantIdOrderByReceivedAtDesc(tenantId);
            for (MarketingCampaignReply rep : existingReplies) {
                if (isBounceOrFailedDelivery(rep.getSenderEmail(), rep.getSubject())) {
                    replyRepository.delete(rep);
                    continue;
                }
                if (rep.getSenderEmail() != null && !rep.getSenderEmail().isBlank()) {
                    if (!eventRepository.existsByTenantIdAndEventTypeAndContactEmail(tenantId, "OPEN", rep.getSenderEmail())) {
                        MarketingCampaignEvent openEvent = new MarketingCampaignEvent(
                                UUID.randomUUID(),
                                tenantId,
                                rep.getCampaignId(),
                                rep.getSenderEmail(),
                                "OPEN",
                                null,
                                "IMAP-Verified",
                                "Confirmed Open via Inbound Reply"
                        );
                        eventRepository.save(openEvent);
                    }
                }
            }
        } catch (Exception backfillEx) {
            log.debug("Backfill open event note: {}", backfillEx.getMessage());
        }

        String imapHost = imap.host();
        int imapPort = imap.port();
        String imapUsername = imap.username();
        String imapPassword = imap.password();
        String imapFolder = imap.folder();

        Store store = null;
        Folder folder = null;

        try {
            Properties props = new Properties();
            props.put("mail.store.protocol", "imaps");
            props.put("mail.imaps.host", imapHost);
            props.put("mail.imaps.port", String.valueOf(imapPort));
            props.put("mail.imaps.ssl.enable", "true");
            props.put("mail.imaps.timeout", "10000");
            props.put("mail.imaps.connectiontimeout", "10000");

            Session session = Session.getInstance(props);
            store = session.getStore("imaps");
            store.connect(imapHost, imapPort, imapUsername, imapPassword);

            folder = store.getFolder(imapFolder);
            folder.open(Folder.READ_ONLY);

            int totalMsgs = folder.getMessageCount();
            int startIdx = Math.max(1, totalMsgs - 250); // scan last 250 emails

            Message[] messages = totalMsgs > 0 ? folder.getMessages(startIdx, totalMsgs) : new Message[0];
            if (messages.length > 0) {
                FetchProfile fp = new FetchProfile();
                fp.add(FetchProfile.Item.ENVELOPE);
                fp.add("Message-ID");
                fp.add("In-Reply-To");
                fp.add("References");
                folder.fetch(messages, fp);
            }

            List<MarketingContact> tenantContacts = contactRepository.findAllByTenantIdOrderByCreatedAtDesc(tenantId);
            Map<String, MarketingContact> contactByEmail = new HashMap<>();
            for (MarketingContact c : tenantContacts) {
                if (c.getEmail() != null) {
                    contactByEmail.put(c.getEmail().toLowerCase(Locale.ROOT).trim(), c);
                }
            }

            List<MarketingProposal> tenantProposals = proposalRepository.findAllByTenantIdOrderByUpdatedAtDesc(tenantId);
            Map<String, MarketingProposal> proposalByEmail = new HashMap<>();
            for (MarketingProposal p : tenantProposals) {
                if (p.getContactEmail() != null && !p.getContactEmail().isBlank()) {
                    proposalByEmail.put(p.getContactEmail().toLowerCase(Locale.ROOT).trim(), p);
                }
            }

            for (int i = messages.length - 1; i >= 0; i--) {
                Message msg = messages[i];
                try {
                    String[] msgIdHeaders = msg.getHeader("Message-ID");
                    long fallbackTs = msg.getSentDate() != null ? msg.getSentDate().getTime()
                            : (msg.getReceivedDate() != null ? msg.getReceivedDate().getTime() : System.currentTimeMillis());
                    String rawMsgId = (msgIdHeaders != null && msgIdHeaders.length > 0 && msgIdHeaders[0] != null && !msgIdHeaders[0].isBlank())
                            ? msgIdHeaders[0].trim()
                            : "msg-" + msg.getMessageNumber() + "-" + fallbackTs;
                    if (rawMsgId.length() > 250) {
                        rawMsgId = "sha256-" + HexFormat.of().formatHex(
                                MessageDigest.getInstance("SHA-256").digest(rawMsgId.getBytes(StandardCharsets.UTF_8)));
                    }

                    if (replyRepository.existsByTenantIdAndMessageId(tenantId, rawMsgId)) {
                        continue;
                    }

                    Address[] fromAddresses = msg.getFrom();
                    if (fromAddresses == null || fromAddresses.length == 0) continue;

                    String senderEmail = "";
                    String senderName = "";
                    if (fromAddresses[0] instanceof InternetAddress ia) {
                        senderEmail = ia.getAddress() != null ? ia.getAddress().toLowerCase(Locale.ROOT).trim() : "";
                        senderName = ia.getPersonal() != null ? ia.getPersonal().trim() : "";
                    } else {
                        senderEmail = fromAddresses[0].toString().toLowerCase(Locale.ROOT).trim();
                    }

                    String subject = msg.getSubject() != null ? msg.getSubject() : "No Subject";
                    if (isBounceOrFailedDelivery(senderEmail, subject)) {
                        continue;
                    }

                    // Only ignore outgoing emails sent by our own mailbox
                    if (senderEmail.isBlank() || senderEmail.equalsIgnoreCase(imapUsername)) {
                        continue;
                    }

                    MarketingContact matchedContact = contactByEmail.get(senderEmail);
                    String schoolName = "";
                    UUID contactId = null;

                    if (matchedContact != null) {
                        contactId = matchedContact.getId();
                        schoolName = matchedContact.getCompany() != null ? matchedContact.getCompany() : "";
                        if (senderName.isBlank() && matchedContact.getFirstName() != null) {
                            senderName = (matchedContact.getFirstName() + " " + (matchedContact.getLastName() != null ? matchedContact.getLastName() : "")).trim();
                        }
                    } else {
                        // Check if sender matches any Proposal contact
                        MarketingProposal matchedProposal = proposalByEmail.get(senderEmail);
                        if (matchedProposal != null) {
                            schoolName = matchedProposal.getClientCompany() != null ? matchedProposal.getClientCompany() : "";
                            if (senderName.isBlank() && matchedProposal.getContactName() != null) {
                                senderName = matchedProposal.getContactName();
                            }
                        } else if (senderEmail.contains("@")) {
                            // Check if domain matches any contact or proposal
                            String senderDomain = senderEmail.substring(senderEmail.indexOf("@") + 1);
                            for (MarketingContact c : tenantContacts) {
                                if (c.getEmail() != null && c.getEmail().toLowerCase(Locale.ROOT).endsWith("@" + senderDomain)) {
                                    matchedContact = c;
                                    contactId = c.getId();
                                    schoolName = c.getCompany() != null ? c.getCompany() : "";
                                    break;
                                }
                            }
                            if (schoolName.isBlank()) {
                                for (MarketingProposal p : tenantProposals) {
                                    if (p.getContactEmail() != null && p.getContactEmail().toLowerCase(Locale.ROOT).endsWith("@" + senderDomain)) {
                                        schoolName = p.getClientCompany() != null ? p.getClientCompany() : "";
                                        break;
                                    }
                                }
                            }
                        }
                    }

                    String[] inReplyToHeaders = msg.getHeader("In-Reply-To");
                    String inReplyTo = (inReplyToHeaders != null && inReplyToHeaders.length > 0) ? inReplyToHeaders[0].trim() : null;
                    if (inReplyTo == null || inReplyTo.isBlank()) {
                        String[] refHeaders = msg.getHeader("References");
                        if (refHeaders != null && refHeaders.length > 0 && refHeaders[0] != null && !refHeaders[0].isBlank()) {
                            inReplyTo = refHeaders[0].trim();
                        }
                    }

                    if (schoolName.isBlank() && senderEmail.contains("@")) {
                        String domainPart = senderEmail.substring(senderEmail.indexOf("@") + 1)
                                .replace(".com", "").replace(".ca", "").replace(".org", "").replace(".in", "");
                        if (!domainPart.isBlank()) {
                            schoolName = Character.toUpperCase(domainPart.charAt(0)) + domainPart.substring(1);
                        }
                    }

                    String body = extractBodyText(msg);
                    String cleanReply = extractCleanReply(body);
                    String snippet = cleanReply.length() > 240 ? cleanReply.substring(0, 240) + "..." : cleanReply;
                    if (snippet.isBlank()) {
                        snippet = body.length() > 240 ? body.substring(0, 240) + "..." : body;
                    }

                    Instant receivedAt = msg.getReceivedDate() != null ? msg.getReceivedDate().toInstant() :
                            (msg.getSentDate() != null ? msg.getSentDate().toInstant() : Instant.now());

                    MarketingCampaignReply reply = new MarketingCampaignReply(
                            UUID.randomUUID(),
                            tenantId,
                            null, // campaignId can be linked via inReplyTo if formatted
                            contactId,
                            truncate(senderEmail, 320),
                            truncate(senderName, 200),
                            truncate(imapUsername, 320),
                            truncate(subject, 500),
                            truncate(snippet, 1000),
                            body,
                            null,
                            truncate(rawMsgId, 255),
                            truncate(inReplyTo, 255),
                            truncate(schoolName, 200),
                            receivedAt
                    );

                    replyRepository.save(reply);
                    newRepliesCount++;

                    // Auto-record a confirmed OPEN event if one is not recorded yet (a reply confirms the email was opened)
                    try {
                        if (!eventRepository.existsByTenantIdAndEventTypeAndContactEmail(tenantId, "OPEN", senderEmail)) {
                            MarketingCampaignEvent openEvent = new MarketingCampaignEvent(
                                    UUID.randomUUID(),
                                    tenantId,
                                    null,
                                    senderEmail,
                                    "OPEN",
                                    null,
                                    "IMAP-Verified",
                                    "Confirmed Open via Inbound Reply"
                            );
                            eventRepository.save(openEvent);
                            log.info("Auto-registered confirmed OPEN event for replying recipient: {}", senderEmail);
                        }
                    } catch (Exception ex) {
                        log.debug("Could not auto-register confirmed OPEN event: {}", ex.getMessage());
                    }

                    // Mark contact status as REPLIED
                    if (matchedContact != null) {
                        matchedContact.setCustomerStatus("REPLIED");
                        contactRepository.save(matchedContact);
                    }

                    log.info("Synchronized incoming email reply from: {} ({}) for tenant: {}", senderEmail, schoolName, tenantId);
                } catch (Exception msgEx) {
                    log.warn("Failed to parse incoming email message: {}", msgEx.getMessage());
                }
            }

            lastSyncByTenant.put(tenantId, Instant.now());
            result.put("status", "SUCCESS");
            result.put("message", "IMAP sync completed successfully");
            result.put("newReplies", newRepliesCount);
            result.put("totalReplies", replyRepository.countByTenantId(tenantId));
            result.put("unreadReplies", replyRepository.countByTenantIdAndIsReadFalse(tenantId));

        } catch (Exception e) {
            log.error("IMAP synchronization failed: {}", e.getMessage(), e);
            result.put("status", "ERROR");
            result.put("message", "IMAP sync failed: " + e.getMessage());
            result.put("newReplies", newRepliesCount);
            result.put("totalReplies", replyRepository.countByTenantId(tenantId));
        } finally {
            try {
                if (folder != null && folder.isOpen()) folder.close(false);
                if (store != null && store.isConnected()) store.close();
            } catch (Exception ex) {
                log.debug("Error closing IMAP resources: {}", ex.getMessage());
            }
        }

        return result;
    }

    private String extractBodyText(Part part) throws Exception {
        if (part.isMimeType("text/plain")) {
            Object content = part.getContent();
            return content != null ? content.toString() : "";
        } else if (part.isMimeType("text/html")) {
            Object content = part.getContent();
            String html = content != null ? content.toString() : "";
            return html.replaceAll("<[^>]*>", " ").replaceAll("\\s+", " ").trim();
        } else if (part.isMimeType("multipart/*")) {
            Multipart mp = (Multipart) part.getContent();
            String htmlFallback = "";
            for (int i = 0; i < mp.getCount(); i++) {
                var bp = mp.getBodyPart(i);
                if (bp.isMimeType("text/plain")) {
                    String sub = extractBodyText(bp);
                    if (!sub.isBlank()) return sub.trim();
                } else {
                    String sub = extractBodyText(bp);
                    if (!sub.isBlank() && htmlFallback.isBlank()) {
                        htmlFallback = sub.trim();
                    }
                }
            }
            return htmlFallback;
        }
        return "";
    }

    private String extractCleanReply(String fullText) {
        if (fullText == null || fullText.isBlank()) return "";
        String normalized = fullText.replace("\r\n", "\n").replace("\r", "\n");
        String[] patterns = new String[] {
            "(?i)\\n\\s*On\\s+.+?\\bwrote:\\s*",
            "(?i)\\n\\s*-{3,}\\s*Original Message\\s*-{3,}",
            "(?i)\\n\\s*From:\\s+.+?\\n(?:Sent|Date):\\s+",
            "(?i)\\n\\s*_{8,}",
            "(?i)\\n\\s*-{8,}",
            "(?i)\\n\\s*>\\s*"
        };
        for (String pat : patterns) {
            java.util.regex.Matcher m = java.util.regex.Pattern.compile(pat).matcher(normalized);
            if (m.find() && m.start() > 0) {
                String reply = normalized.substring(0, m.start()).trim();
                if (!reply.isBlank()) {
                    return reply;
                }
            }
        }
        return normalized.trim();
    }

    private boolean isBounceOrFailedDelivery(String senderEmail, String subject) {
        String sender = senderEmail != null ? senderEmail.toLowerCase(Locale.ROOT) : "";
        String subj = subject != null ? subject.toLowerCase(Locale.ROOT) : "";
        if (sender.contains("mailer-daemon")
                || sender.contains("postmaster")
                || sender.startsWith("bounce")
                || sender.contains("+bounces")) {
            return true;
        }
        return subj.contains("mail delivery failed")
                || subj.contains("undelivered mail returned")
                || subj.contains("delivery status notification")
                || subj.contains("undeliverable")
                || subj.contains("failure notice")
                || subj.contains("returned mail");
    }

    private String truncate(String val, int maxLen) {
        if (val == null) return null;
        return val.length() <= maxLen ? val : val.substring(0, maxLen);
    }
}
