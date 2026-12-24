package com.example.agentic_ai_platform.marketing.controller;

import com.example.agentic_ai_platform.auth.entity.Tenant;
import com.example.agentic_ai_platform.auth.repository.TenantRepository;
import com.example.agentic_ai_platform.marketing.entity.MarketingBlogPost;
import com.example.agentic_ai_platform.marketing.repository.MarketingBlogPostRepository;
import com.example.agentic_ai_platform.marketing.service.BlogPublishingService;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Unauthenticated Java-rendered public blog website + JSON/RSS endpoints
 * (/api/public/blogs/** and /blogs/**). Zero extra hosting required.
 */
@RestController
@RequestMapping({"/api/public/blogs", "/blogs"})
public class PublicBlogController {

    private static final List<String> PUBLIC_STATUSES = List.of("PUBLISHED", "PARTIAL");
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("MMMM d, yyyy").withZone(ZoneOffset.UTC);

    private final MarketingBlogPostRepository postRepository;
    private final BlogPublishingService publishingService;
    private final TenantRepository tenantRepository;

    public PublicBlogController(MarketingBlogPostRepository postRepository, BlogPublishingService publishingService) {
        this(postRepository, publishingService, null);
    }

    @Autowired
    public PublicBlogController(
            MarketingBlogPostRepository postRepository,
            BlogPublishingService publishingService,
            TenantRepository tenantRepository) {
        this.postRepository = postRepository;
        this.publishingService = publishingService;
        this.tenantRepository = tenantRepository;
    }

    private Tenant resolveBrandTenant(String brand) {
        if (brand == null || brand.isBlank() || tenantRepository == null) return null;
        String clean = brand.trim();
        try {
            return tenantRepository.findById(UUID.fromString(clean)).orElse(null);
        } catch (IllegalArgumentException ignored) {
            return tenantRepository.findBySlugIgnoreCase(clean).orElse(null);
        }
    }

    private List<MarketingBlogPost> fetchPublishedForBrand(Tenant brandTenant) {
        List<MarketingBlogPost> all = postRepository.findByStatusInOrderByPublishedAtDesc(PUBLIC_STATUSES);
        if (brandTenant == null) return all.stream().limit(60).toList();
        return all.stream()
                .filter(p -> brandTenant.getId().equals(p.getTenantId()))
                .limit(60)
                .toList();
    }

    @GetMapping
    public List<Map<String, Object>> listPublished(@RequestParam(required = false) String brand) {
        return fetchPublishedForBrand(resolveBrandTenant(brand)).stream()
                .map(this::toPublicSummaryDto)
                .toList();
    }

    @GetMapping(value = {"/portal", "/site"}, produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> publicBlogPortal(@RequestParam(required = false) String brand) {
        return renderPortal(resolveBrandTenant(brand));
    }

    @GetMapping(value = "/site/{brand}", produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> publicBrandSite(@PathVariable String brand) {
        Tenant t = resolveBrandTenant(brand);
        if (t == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Brand blog site not found");
        }
        return renderPortal(t);
    }

    @GetMapping("/{slug}/cover")
    public ResponseEntity<byte[]> getCoverImage(@PathVariable String slug) {
        MarketingBlogPost p = postRepository.findBySlug(slug)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cover image not found"));
        byte[] data = p.getCoverImageData();
        if (data == null || data.length == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Cover image not generated for this post");
        }
        MediaType mt = MediaType.IMAGE_PNG;
        if (p.getCoverImageMime() != null && !p.getCoverImageMime().isBlank()) {
            try {
                mt = MediaType.parseMediaType(p.getCoverImageMime());
            } catch (Exception ignored) {}
        }
        return ResponseEntity.ok()
                .contentType(mt)
                .cacheControl(CacheControl.noStore().mustRevalidate())
                .header("Pragma", "no-cache")
                .header("Expires", "0")
                .body(data);
    }

    @GetMapping("/{slug}")
    public Map<String, Object> getBySlug(@PathVariable String slug) {
        MarketingBlogPost p = postRepository.findBySlugAndStatusIn(slug, PUBLIC_STATUSES)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Published blog not found"));
        Map<String, Object> m = toPublicSummaryDto(p);
        m.put("htmlContent", sanitizeArticleHtml(p.getHtmlContent()));
        m.put("markdownContent", p.getMarkdownContent() != null ? p.getMarkdownContent() : "");
        return m;
    }

    public ResponseEntity<String> publicBlogPortal() {
        return renderPortal(null);
    }

    private ResponseEntity<String> renderPortal(Tenant brandTenant) {
        List<MarketingBlogPost> posts = fetchPublishedForBrand(brandTenant);
        String brandName = brandTenant != null ? brandTenant.getName() : "O2i Insights & Blog";
        String brandSubtitle = (brandTenant != null && brandTenant.getBrandSubtitle() != null && !brandTenant.getBrandSubtitle().isBlank())
                ? brandTenant.getBrandSubtitle()
                : "Practical deep-dives, playbooks, and insights published automatically.";
        String portalLink = (brandTenant != null && brandTenant.getSlug() != null && !brandTenant.getSlug().isBlank())
                ? ("/api/public/blogs/site/" + esc(brandTenant.getSlug()))
                : "/api/public/blogs/portal";
        String rssLink = (brandTenant != null && brandTenant.getSlug() != null && !brandTenant.getSlug().isBlank())
                ? ("/api/public/blogs/site/" + esc(brandTenant.getSlug()) + "/rss.xml")
                : "/api/public/blogs/rss.xml";

        Set<String> allTags = new LinkedHashSet<>();
        for (MarketingBlogPost p : posts) {
            for (String t : parseTags(p.getTags())) {
                allTags.add(t);
            }
        }

        StringBuilder tagPills = new StringBuilder();
        tagPills.append("<button class=\"pill active\" data-tag=\"ALL\" onclick=\"filterTag('ALL', this)\">All Articles (")
                .append(posts.size()).append(")</button>");
        allTags.stream().limit(14).forEach(tag -> tagPills
                .append("<button class=\"pill\" data-tag=\"")
                .append(esc(tag.toLowerCase()))
                .append("\" onclick=\"filterTag('")
                .append(escJs(tag.toLowerCase()))
                .append("', this)\">#")
                .append(esc(tag))
                .append("</button>"));

        StringBuilder heroHtml = new StringBuilder();
        StringBuilder cardsHtml = new StringBuilder();

        if (posts.isEmpty()) {
            heroHtml.append("""
                    <div class="empty">
                      <h2>No Published Blogs Yet</h2>
                      <p>Publish an article from Blog Studio and it will automatically appear here on your public website.</p>
                    </div>
                    """);
        } else {
            MarketingBlogPost featured = posts.get(0);
            String featuredUrl = esc(publishingService.buildBuiltinPublicUrl(featured.getSlug()));
            String featuredDate = formatDate(featured);
            int featuredReadMin = estimateReadMinutes(featured.getHtmlContent());
            String featuredExcerpt = excerptOf(featured, 240);
            StringBuilder featuredTagsHtml = new StringBuilder();
            for (String t : parseTags(featured.getTags())) {
                featuredTagsHtml.append("<span class=\"tag\">#").append(esc(t)).append("</span>");
            }

            String featuredCoverHtml = (featured.getCoverImageUrl() != null && !featured.getCoverImageUrl().isBlank())
                    ? "<img class=\"hero-cover\" src=\"/api/public/blogs/" + esc(featured.getSlug()) + "/cover\" alt=\"" + esc(featured.getTitle()) + "\" />"
                    : "";

            heroHtml.append("""
                    <article class="hero-card blog-item" data-tags="%s" data-search="%s">
                      %s
                      <div class="hero-meta">
                        <span class="featured-badge">Featured Article</span>
                        <span>%s</span>
                        <span>·</span>
                        <span>%d min read</span>
                      </div>
                      <h2><a href="%s">%s</a></h2>
                      <p class="hero-excerpt">%s</p>
                      <div class="hero-footer">
                        <div class="tag-row">%s</div>
                        <a class="cta-btn" href="%s">Read Full Article &rarr;</a>
                      </div>
                    </article>
                    """.formatted(
                    esc(lowerTagsAttr(featured)),
                    esc((featured.getTitle() + " " + excerptOf(featured, 240) + " " + safeStr(featured.getTags())).toLowerCase()),
                    featuredCoverHtml,
                    esc(featuredDate),
                    featuredReadMin,
                    featuredUrl,
                    esc(featured.getTitle()),
                    esc(featuredExcerpt),
                    featuredTagsHtml.toString(),
                    featuredUrl
            ));

            for (int i = 1; i < posts.size(); i++) {
                MarketingBlogPost p = posts.get(i);
                String url = esc(publishingService.buildBuiltinPublicUrl(p.getSlug()));
                String dateStr = formatDate(p);
                int readMin = estimateReadMinutes(p.getHtmlContent());
                String excerpt = excerptOf(p, 155);
                StringBuilder cardTags = new StringBuilder();
                List<String> tList = parseTags(p.getTags());
                for (int ti = 0; ti < Math.min(3, tList.size()); ti++) {
                    cardTags.append("<span class=\"tag\">#").append(esc(tList.get(ti))).append("</span>");
                }

                String cardCoverHtml = (p.getCoverImageUrl() != null && !p.getCoverImageUrl().isBlank())
                        ? "<img class=\"card-cover\" src=\"/api/public/blogs/" + esc(p.getSlug()) + "/cover\" alt=\"" + esc(p.getTitle()) + "\" />"
                        : "";

                cardsHtml.append("""
                        <article class="post-card blog-item" data-tags="%s" data-search="%s" onclick="window.location.href='%s'">
                          %s
                          <div class="card-top">
                            <span class="card-date">%s</span>
                            <span class="read-pill">%d min read</span>
                          </div>
                          <h3><a href="%s">%s</a></h3>
                          <p>%s</p>
                          <div class="card-foot">
                            <div class="tag-row">%s</div>
                            <span class="read-link">Read &rarr;</span>
                          </div>
                        </article>
                        """.formatted(
                        esc(lowerTagsAttr(p)),
                        esc((p.getTitle() + " " + excerpt + " " + safeStr(p.getTags())).toLowerCase()),
                        url,
                        cardCoverHtml,
                        esc(dateStr),
                        readMin,
                        url,
                        esc(p.getTitle()),
                        esc(excerpt),
                        cardTags.toString()
                ));
            }
        }

        String html = """
                <!doctype html>
                <html lang="en">
                <head>
                  <meta charset="utf-8" />
                  <meta name="viewport" content="width=device-width, initial-scale=1" />
                  <title>O2i Insights · Enterprise AI Blog</title>
                  <meta name="description" content="Insights, guides, and architectural perspectives on enterprise AI, automation workflows, and autonomous operations." />
                  <style>
                    :root {
                      --bg: #f8fafc;
                      --surface: #ffffff;
                      --surface-soft: #f1f5f9;
                      --text: #0f172a;
                      --muted: #475569;
                      --subtle: #64748b;
                      --border: #e2e8f0;
                      --accent: #2563eb;
                      --accent-2: #7c3aed;
                      --shadow: 0 10px 30px rgba(15, 23, 42, 0.06);
                    }
                    html[data-theme="dark"] {
                      --bg: #090e1a;
                      --surface: #111827;
                      --surface-soft: #1e293b;
                      --text: #f8fafc;
                      --muted: #cbd5e1;
                      --subtle: #94a3b8;
                      --border: rgba(148, 163, 184, 0.18);
                      --accent: #3b82f6;
                      --accent-2: #8b5cf6;
                      --shadow: 0 14px 36px rgba(0, 0, 0, 0.35);
                    }
                    * { box-sizing: border-box; }
                    body {
                      margin: 0;
                      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
                      background: var(--bg);
                      color: var(--text);
                      line-height: 1.65;
                      transition: background .2s ease, color .2s ease;
                    }
                    a { color: inherit; text-decoration: none; }
                    .nav {
                      position: sticky; top: 0; z-index: 40;
                      background: color-mix(in srgb, var(--surface) 88%, transparent);
                      backdrop-filter: blur(12px);
                      border-bottom: 1px solid var(--border);
                    }
                    .nav-inner {
                      max-width: 1180px; margin: 0 auto; padding: 14px 22px;
                      display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap;
                    }
                    .brand { display: flex; align-items: center; gap: 10px; font-weight: 800; font-size: 18px; letter-spacing: -.02em; }
                    .brand-dot {
                      width: 30px; height: 30px; border-radius: 9px;
                      background: linear-gradient(135deg, var(--accent), var(--accent-2));
                      display: grid; place-items: center; color: #fff; font-size: 13px; font-weight: 900;
                    }
                    .nav-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
                    .search-box {
                      border: 1px solid var(--border); background: var(--surface-soft); color: var(--text);
                      border-radius: 999px; padding: 8px 15px; font-size: 13px; width: 250px; outline: none;
                    }
                    .search-box:focus { border-color: var(--accent); }
                    .btn-ghost {
                      border: 1px solid var(--border); background: var(--surface); color: var(--muted);
                      border-radius: 999px; padding: 7px 14px; font-size: 12.5px; font-weight: 600; cursor: pointer;
                    }
                    .btn-ghost:hover { border-color: var(--accent); color: var(--accent); }
                    .container { max-width: 1180px; margin: 0 auto; padding: 34px 22px 72px; }
                    .header-intro { margin-bottom: 24px; }
                    .header-intro h1 { margin: 0 0 8px; font-size: clamp(28px, 4vw, 42px); letter-spacing: -.03em; line-height: 1.15; }
                    .header-intro p { margin: 0; color: var(--muted); font-size: 15.5px; max-width: 720px; }
                    .pill-bar { display: flex; gap: 8px; flex-wrap: wrap; margin: 20px 0 28px; }
                    .pill {
                      border: 1px solid var(--border); background: var(--surface); color: var(--muted);
                      padding: 6px 14px; border-radius: 999px; font-size: 12.5px; font-weight: 600; cursor: pointer;
                      transition: all .15s ease;
                    }
                    .pill:hover { border-color: var(--accent); color: var(--accent); }
                    .pill.active {
                      background: linear-gradient(135deg, var(--accent), var(--accent-2));
                      color: #fff; border-color: transparent;
                    }
                    .hero-card {
                      background: var(--surface); border: 1px solid var(--border); border-radius: 18px;
                      padding: 32px; box-shadow: var(--shadow); margin-bottom: 28px;
                      position: relative; overflow: hidden;
                    }
                    .hero-card::before {
                      content: ""; position: absolute; top: 0; left: 0; right: 0; height: 4px;
                      background: linear-gradient(90deg, var(--accent), var(--accent-2));
                    }
                    .hero-meta { display: flex; align-items: center; gap: 10px; font-size: 12.5px; color: var(--subtle); flex-wrap: wrap; margin-bottom: 12px; }
                    .featured-badge {
                      padding: 3px 10px; border-radius: 999px; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: .04em;
                      background: rgba(37, 99, 235, 0.12); color: var(--accent);
                    }
                    .hero-card h2 { margin: 0 0 12px; font-size: clamp(22px, 3vw, 31px); line-height: 1.25; letter-spacing: -.02em; }
                    .hero-card h2 a:hover { color: var(--accent); }
                    .hero-cover { width: 100%; max-height: 360px; object-fit: cover; border-radius: 12px; margin-bottom: 18px; display: block; border: 1px solid var(--border); }
                    .card-cover { width: 100%; height: 175px; object-fit: cover; border-radius: 10px; margin-bottom: 14px; display: block; border: 1px solid var(--border); }
                    .hero-excerpt { margin: 0 0 20px; color: var(--muted); font-size: 15.5px; max-width: 860px; }
                    .hero-footer { display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap; }
                    .cta-btn {
                      display: inline-flex; align-items: center; gap: 6px; padding: 10px 18px; border-radius: 10px;
                      background: linear-gradient(135deg, var(--accent), var(--accent-2)); color: #fff;
                      font-size: 13.5px; font-weight: 700;
                    }
                    .grid {
                      display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 20px;
                    }
                    .post-card {
                      background: var(--surface); border: 1px solid var(--border); border-radius: 16px;
                      padding: 22px; display: flex; flex-direction: column; justify-content: space-between;
                      cursor: pointer; transition: transform .16s ease, box-shadow .16s ease, border-color .16s ease;
                    }
                    .post-card:hover { transform: translateY(-3px); box-shadow: var(--shadow); border-color: rgba(37,99,235,0.4); }
                    .card-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; font-size: 12px; color: var(--subtle); }
                    .read-pill {
                      padding: 2px 9px; border-radius: 999px; background: var(--surface-soft);
                      color: var(--muted); font-size: 11px; font-weight: 600;
                    }
                    .post-card h3 { margin: 0 0 10px; font-size: 18px; line-height: 1.35; letter-spacing: -.01em; }
                    .post-card p { margin: 0 0 18px; font-size: 13.8px; color: var(--muted); flex: 1; }
                    .card-foot { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding-top: 12px; border-top: 1px solid var(--border); }
                    .tag-row { display: flex; gap: 6px; flex-wrap: wrap; }
                    .tag {
                      font-size: 11px; padding: 3px 9px; border-radius: 6px;
                      background: var(--surface-soft); color: var(--subtle); font-weight: 600;
                    }
                    .read-link { font-size: 12.5px; font-weight: 700; color: var(--accent); white-space: nowrap; }
                    .empty {
                      text-align: center; padding: 64px 20px; background: var(--surface);
                      border: 1px solid var(--border); border-radius: 16px; color: var(--muted);
                    }
                    .footer {
                      border-top: 1px solid var(--border); padding: 26px 22px; text-align: center;
                      font-size: 12.5px; color: var(--subtle);
                    }
                    .hidden { display: none !important; }
                  </style>
                </head>
                <body>
                  <header class="nav">
                    <div class="nav-inner">
                      <a class="brand" href="__PORTAL_LINK__">
                        <span class="brand-dot">B</span>
                        <span>__BRAND_NAME__</span>
                      </a>
                      <div class="nav-actions">
                        <input id="searchInput" class="search-box" type="search" placeholder="Search articles, topics..." oninput="applyFilters()" />
                        <a class="btn-ghost" href="__RSS_LINK__" target="_blank">RSS Feed</a>
                        <button class="btn-ghost" type="button" onclick="toggleTheme()" id="themeBtn">Dark Mode</button>
                      </div>
                    </div>
                  </header>

                  <main class="container">
                    <section class="header-intro">
                      <h1>__BRAND_NAME__</h1>
                      <p>__BRAND_SUBTITLE__</p>
                    </section>

                    <div class="pill-bar">__TAG_PILLS__</div>
                    __HERO_HTML__
                    <section class="grid" id="postsGrid">__CARDS_HTML__</section>
                    <div id="noMatch" class="empty hidden">
                      <h3>No matching articles</h3>
                      <p>Try clearing the search query or selecting "All Articles".</p>
                    </div>
                  </main>

                  <footer class="footer">
                    Powered by O2i Enterprise AI Java Web Platform · <a href="/api/public/blogs" style="color:var(--accent)">JSON API</a> · <a href="/api/public/blogs/rss.xml" style="color:var(--accent)">RSS 2.0</a>
                  </footer>

                  <script>
                    var activeTag = 'ALL';
                    (function initTheme() {
                      var saved = localStorage.getItem('o2i_blog_theme') || 'light';
                      document.documentElement.setAttribute('data-theme', saved);
                      var btn = document.getElementById('themeBtn');
                      if (btn) btn.textContent = saved === 'dark' ? 'Light Mode' : 'Dark Mode';
                    })();
                    function toggleTheme() {
                      var cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
                      var next = cur === 'dark' ? 'light' : 'dark';
                      document.documentElement.setAttribute('data-theme', next);
                      localStorage.setItem('o2i_blog_theme', next);
                      document.getElementById('themeBtn').textContent = next === 'dark' ? 'Light Mode' : 'Dark Mode';
                    }
                    function filterTag(tag, btn) {
                      activeTag = tag;
                      document.querySelectorAll('.pill').forEach(function(p) { p.classList.remove('active'); });
                      if (btn) btn.classList.add('active');
                      applyFilters();
                    }
                    function applyFilters() {
                      var q = (document.getElementById('searchInput').value || '').trim().toLowerCase();
                      var items = document.querySelectorAll('.blog-item');
                      var visibleCount = 0;
                      items.forEach(function(el) {
                        var tags = (el.getAttribute('data-tags') || '').split('|');
                        var search = el.getAttribute('data-search') || '';
                        var tagOk = activeTag === 'ALL' || tags.indexOf(activeTag) !== -1;
                        var qOk = !q || search.indexOf(q) !== -1;
                        if (tagOk && qOk) {
                          el.classList.remove('hidden');
                          visibleCount++;
                        } else {
                          el.classList.add('hidden');
                        }
                      });
                      var noMatch = document.getElementById('noMatch');
                      if (noMatch) {
                        if (items.length > 0 && visibleCount === 0) noMatch.classList.remove('hidden');
                        else noMatch.classList.add('hidden');
                      }
                    }
                  </script>
                </body>
                </html>
                """
                .replace("__PORTAL_LINK__", portalLink)
                .replace("__RSS_LINK__", rssLink)
                .replace("__BRAND_NAME__", esc(brandName))
                .replace("__BRAND_SUBTITLE__", esc(brandSubtitle))
                .replace("__TAG_PILLS__", tagPills.toString())
                .replace("__HERO_HTML__", heroHtml.toString())
                .replace("__CARDS_HTML__", cardsHtml.toString());

        return ResponseEntity.ok().contentType(MediaType.TEXT_HTML).body(html);
    }

    @GetMapping(value = "/{slug}/view", produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> viewHtmlPage(@PathVariable String slug) {
        MarketingBlogPost p = postRepository.findBySlugAndStatusIn(slug, PUBLIC_STATUSES)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Published blog not found"));

        String dateStr = formatDate(p);
        int readMin = estimateReadMinutes(p.getHtmlContent());
        String meta = esc(p.getMetaDescription() != null ? p.getMetaDescription() : p.getTitle());
        String currentUrl = publishingService.buildBuiltinPublicUrl(p.getSlug());

        StringBuilder tagPills = new StringBuilder();
        for (String t : parseTags(p.getTags())) {
            tagPills.append("<span class=\"tag\">#").append(esc(t)).append("</span>");
        }

        List<MarketingBlogPost> morePosts = postRepository.findByStatusInOrderByPublishedAtDesc(PUBLIC_STATUSES).stream()
                .filter(other -> other.getTenantId().equals(p.getTenantId()) && !other.getId().equals(p.getId()))
                .limit(3)
                .toList();

        Tenant postTenant = tenantRepository != null ? tenantRepository.findById(p.getTenantId()).orElse(null) : null;
        String backPortalUrl = (postTenant != null && postTenant.getSlug() != null && !postTenant.getSlug().isBlank())
                ? ("/api/public/blogs/site/" + esc(postTenant.getSlug()))
                : "/api/public/blogs/portal";
        String brandBadge = postTenant != null && postTenant.getName() != null ? postTenant.getName() : "O2i Insights & Editorial";

        StringBuilder relatedHtml = new StringBuilder();
        if (!morePosts.isEmpty()) {
            relatedHtml.append("<section class=\"related\"><h3>More from O2i Insights</h3><div class=\"related-grid\">");
            for (MarketingBlogPost rel : morePosts) {
                String relUrl = esc(publishingService.buildBuiltinPublicUrl(rel.getSlug()));
                relatedHtml.append("""
                        <a class="rel-card" href="%s">
                          <div class="rel-date">%s · %d min read</div>
                          <div class="rel-title">%s</div>
                        </a>
                        """.formatted(
                        relUrl,
                        esc(formatDate(rel)),
                        estimateReadMinutes(rel.getHtmlContent()),
                        esc(rel.getTitle())
                ));
            }
            relatedHtml.append("</div></section>");
        }

        String html = """
                <!doctype html>
                <html lang="en">
                <head>
                  <meta charset="utf-8" />
                  <meta name="viewport" content="width=device-width, initial-scale=1" />
                  <title>__PAGE_TITLE__ · O2i Insights</title>
                  <meta name="description" content="__META_DESC__" />
                  __OG_IMAGE_META__
                  <style>
                    :root {
                      --bg: #ffffff;
                      --surface: #f8fafc;
                      --text: #0f172a;
                      --muted: #334155;
                      --subtle: #64748b;
                      --border: #e2e8f0;
                      --accent: #2563eb;
                      --accent-2: #7c3aed;
                    }
                    html[data-theme="dark"] {
                      --bg: #0b1120;
                      --surface: #111827;
                      --text: #f8fafc;
                      --muted: #cbd5e1;
                      --subtle: #94a3b8;
                      --border: rgba(148, 163, 184, 0.2);
                      --accent: #60a5fa;
                      --accent-2: #a78bfa;
                    }
                    * { box-sizing: border-box; }
                    body { margin:0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Inter, sans-serif; background:var(--bg); color:var(--text); line-height:1.78; }
                    a { color: var(--accent); text-decoration: none; }
                    .topbar {
                      position: sticky; top: 0; z-index: 30;
                      background: color-mix(in srgb, var(--bg) 90%, transparent);
                      backdrop-filter: blur(10px);
                      border-bottom: 1px solid var(--border);
                    }
                    .topbar-inner {
                      max-width: 900px; margin: 0 auto; padding: 12px 22px;
                      display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
                    }
                    .back-link { font-size: 13.5px; font-weight: 700; color: var(--text); display: inline-flex; align-items: center; gap: 6px; }
                    .back-link:hover { color: var(--accent); }
                    .actions { display: flex; gap: 8px; flex-wrap: wrap; }
                    .btn {
                      border: 1px solid var(--border); background: var(--surface); color: var(--text);
                      padding: 6px 12px; border-radius: 999px; font-size: 12px; font-weight: 600; cursor: pointer;
                    }
                    .btn:hover { border-color: var(--accent); color: var(--accent); }
                    .wrap { max-width:780px; margin:0 auto; padding:42px 22px 72px; }
                    .badge {
                      display:inline-block; padding:4px 12px; border-radius:999px;
                      background:rgba(37,99,235,0.12); color:var(--accent); font-size:11.5px; font-weight:700; letter-spacing:.05em; text-transform:uppercase;
                    }
                    h1 { font-size:clamp(30px,4.2vw,42px); line-height:1.18; letter-spacing:-.025em; margin:16px 0 14px; }
                    .lead { font-size: 18px; color: var(--subtle); line-height: 1.55; margin: 0 0 18px; }
                    .meta { font-size:13px; color:var(--subtle); margin-bottom:32px; padding-bottom:18px; border-bottom:1px solid var(--border); display:flex; gap:10px; flex-wrap:wrap; align-items:center; }
                    article { font-size:17px; color:var(--muted); }
                    article h2 { color:var(--text); font-size:24px; margin:34px 0 12px; letter-spacing:-.015em; }
                    article h3 { color:var(--text); font-size:19.5px; margin:24px 0 8px; }
                    article p { margin:0 0 18px; }
                    article ul, article ol { margin:0 0 20px; padding-left:24px; }
                    article li { margin-bottom:8px; }
                    article blockquote { margin:24px 0; padding:16px 20px; border-left:4px solid var(--accent); background:var(--surface); border-radius:8px; color:var(--text); font-style: italic; }
                    .tag-row { margin-top:34px; display:flex; gap:8px; flex-wrap:wrap; }
                    .tag { font-size:12px; padding:4px 10px; border-radius:8px; background:var(--surface); border:1px solid var(--border); color:var(--subtle); font-weight:600; }
                    .related { margin-top: 52px; padding-top: 28px; border-top: 1px solid var(--border); }
                    .related h3 { margin: 0 0 16px; font-size: 18px; }
                    .related-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 14px; }
                    .rel-card { display: block; padding: 16px; border-radius: 12px; border: 1px solid var(--border); background: var(--surface); color: var(--text); }
                    .rel-card:hover { border-color: var(--accent); }
                    .rel-date { font-size: 11.5px; color: var(--subtle); margin-bottom: 6px; }
                    .rel-title { font-size: 14.5px; font-weight: 700; line-height: 1.35; }
                  </style>
                </head>
                <body>
                  <header class="topbar">
                    <div class="topbar-inner">
                      <a class="back-link" href="__BACK_PORTAL__">&larr; All Blogs</a>
                      <div class="actions">
                        <button class="btn" type="button" onclick="copyLink()" id="copyBtn">Copy Link</button>
                        <a class="btn" href="https://www.linkedin.com/sharing/share-offsite/?url=__ENC_URL__" target="_blank" rel="noreferrer">Share LinkedIn</a>
                        <a class="btn" href="https://wa.me/?text=__ENC_WA__" target="_blank" rel="noreferrer">WhatsApp</a>
                        <button class="btn" type="button" onclick="toggleTheme()" id="themeBtn">Dark Mode</button>
                      </div>
                    </div>
                  </header>

                  <main class="wrap">
                    <span class="badge">__BRAND_BADGE__</span>
                    <h1>__PAGE_TITLE__</h1>
                    __LEAD_HTML__
                    <div class="meta">
                      <span>Published __DATE_STR__</span>
                      <span>·</span>
                      <span>__READ_MIN__ min read</span>
                    </div>
                    <article>__ARTICLE_COVER____ARTICLE_HTML__</article>
                    <div class="tag-row">__TAG_ROW__</div>
                    __RELATED_HTML__
                  </main>

                  <script>
                    (function initTheme() {
                      var saved = localStorage.getItem('o2i_blog_theme') || 'light';
                      document.documentElement.setAttribute('data-theme', saved);
                      document.getElementById('themeBtn').textContent = saved === 'dark' ? 'Light Mode' : 'Dark Mode';
                    })();
                    function toggleTheme() {
                      var cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
                      var next = cur === 'dark' ? 'light' : 'dark';
                      document.documentElement.setAttribute('data-theme', next);
                      localStorage.setItem('o2i_blog_theme', next);
                      document.getElementById('themeBtn').textContent = next === 'dark' ? 'Light Mode' : 'Dark Mode';
                    }
                    function copyLink() {
                      navigator.clipboard && navigator.clipboard.writeText(window.location.href);
                      var btn = document.getElementById('copyBtn');
                      btn.textContent = 'Copied!';
                      setTimeout(function() { btn.textContent = 'Copy Link'; }, 1800);
                    }
                  </script>
                </body>
                </html>
                """
                .replace("__PAGE_TITLE__", esc(p.getTitle()))
                .replace("__BACK_PORTAL__", backPortalUrl)
                .replace("__BRAND_BADGE__", esc(brandBadge))
                .replace("__META_DESC__", meta)
                .replace("__ENC_URL__", urlEnc(currentUrl))
                .replace("__ENC_WA__", urlEnc(p.getTitle() + " - " + currentUrl))
                .replace("__LEAD_HTML__", (p.getMetaDescription() != null && !p.getMetaDescription().isBlank())
                        ? ("<p class=\"lead\">" + esc(p.getMetaDescription()) + "</p>")
                        : "")
                .replace("__DATE_STR__", esc(dateStr))
                .replace("__READ_MIN__", String.valueOf(readMin))
                .replace("__ARTICLE_HTML__", sanitizeArticleHtml(p.getHtmlContent()))
                .replace("__TAG_ROW__", tagPills.toString())
                .replace("__RELATED_HTML__", relatedHtml.toString());

        String ogMeta = (p.getCoverImageUrl() != null && !p.getCoverImageUrl().isBlank())
                ? "<meta property=\"og:image\" content=\"" + esc(p.getCoverImageUrl()) + "\" />"
                : "";
        String safeArticleBody = sanitizeArticleHtml(p.getHtmlContent());
        String articleCover = (p.getCoverImageUrl() != null && !p.getCoverImageUrl().isBlank() && !safeArticleBody.contains("/cover"))
                ? "<figure style=\"margin:0 0 26px;\"><img src=\"/api/public/blogs/" + esc(p.getSlug()) + "/cover\" alt=\"" + esc(p.getTitle())
                  + "\" style=\"width:100%;max-height:440px;object-fit:cover;border-radius:14px;display:block;\" /></figure>"
                : "";

        return ResponseEntity.ok().contentType(MediaType.TEXT_HTML).body(html
                .replace("__OG_IMAGE_META__", ogMeta)
                .replace("__ARTICLE_COVER__", articleCover));
    }

    @GetMapping(value = "/rss.xml", produces = MediaType.APPLICATION_XML_VALUE)
    public ResponseEntity<String> rssFeed(@RequestParam(required = false) String brand) {
        return renderRss(resolveBrandTenant(brand));
    }

    @GetMapping(value = "/site/{brand}/rss.xml", produces = MediaType.APPLICATION_XML_VALUE)
    public ResponseEntity<String> brandRssFeed(@PathVariable String brand) {
        Tenant t = resolveBrandTenant(brand);
        if (t == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Brand RSS feed not found");
        }
        return renderRss(t);
    }

    private ResponseEntity<String> renderRss(Tenant brandTenant) {
        List<MarketingBlogPost> posts = fetchPublishedForBrand(brandTenant);
        String feedTitle = brandTenant != null ? (brandTenant.getName() + " Blog") : "O2i Enterprise AI Blog";
        StringBuilder items = new StringBuilder();
        for (MarketingBlogPost p : posts.stream().limit(25).toList()) {
            String link = publishingService.buildBuiltinPublicUrl(p.getSlug());
            String enclosure = (p.getCoverImageUrl() != null && !p.getCoverImageUrl().isBlank())
                    ? "<enclosure url=\"" + esc(p.getCoverImageUrl()) + "\" type=\"" + esc(p.getCoverImageMime() != null ? p.getCoverImageMime() : "image/png") + "\" length=\"0\" />"
                    : "";
            items.append("<item>")
                    .append("<title>").append(esc(p.getTitle())).append("</title>")
                    .append("<link>").append(esc(link)).append("</link>")
                    .append("<guid>").append(esc(link)).append("</guid>")
                    .append("<description>").append(esc(p.getMetaDescription() != null ? p.getMetaDescription() : p.getTitle())).append("</description>")
                    .append(enclosure)
                    .append("</item>");
        }
        String xml = "<?xml version=\"1.0\" encoding=\"UTF-8\"?><rss version=\"2.0\"><channel>"
                + "<title>" + esc(feedTitle) + "</title>"
                + "<description>Automated AI &amp; Marketing Insights</description>"
                + items
                + "</channel></rss>";
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_XML).body(xml);
    }

    private Map<String, Object> toPublicSummaryDto(MarketingBlogPost p) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", p.getId().toString());
        m.put("title", p.getTitle());
        m.put("slug", p.getSlug());
        m.put("metaDescription", p.getMetaDescription() != null ? p.getMetaDescription() : "");
        m.put("excerpt", excerptOf(p, 180));
        m.put("tags", p.getTags() != null ? p.getTags() : "");
        m.put("readMinutes", estimateReadMinutes(p.getHtmlContent()));
        m.put("publishedAt", p.getPublishedAt() != null ? p.getPublishedAt().toString() : "");
        m.put("updatedAt", p.getUpdatedAt() != null ? p.getUpdatedAt().toString() : "");
        m.put("publicUrl", publishingService.buildBuiltinPublicUrl(p.getSlug()));
        m.put("coverImageUrl", p.getCoverImageUrl() != null ? p.getCoverImageUrl() : "");
        return m;
    }

    private static List<String> parseTags(String raw) {
        if (raw == null || raw.isBlank()) return List.of();
        return Arrays.stream(raw.split(","))
                .map(String::trim)
                .filter(s -> !s.isBlank())
                .distinct()
                .toList();
    }

    private static String lowerTagsAttr(MarketingBlogPost p) {
        return parseTags(p.getTags()).stream()
                .map(String::toLowerCase)
                .reduce((a, b) -> a + "|" + b)
                .orElse("");
    }

    private static String excerptOf(MarketingBlogPost p, int maxLen) {
        if (p.getMetaDescription() != null && !p.getMetaDescription().isBlank()) {
            String desc = p.getMetaDescription().trim();
            return desc.length() <= maxLen ? desc : desc.substring(0, maxLen) + "...";
        }
        String plain = (p.getHtmlContent() != null ? p.getHtmlContent() : "")
                .replaceAll("<[^>]+>", " ")
                .replaceAll("\\s+", " ")
                .trim();
        return plain.length() <= maxLen ? plain : plain.substring(0, maxLen) + "...";
    }

    private static int estimateReadMinutes(String html) {
        if (html == null || html.isBlank()) return 2;
        int words = html.replaceAll("<[^>]+>", " ").trim().split("\\s+").length;
        return Math.max(1, (int) Math.ceil(words / 200.0));
    }

    private static String formatDate(MarketingBlogPost p) {
        return p.getPublishedAt() != null ? DATE_FMT.format(p.getPublishedAt()) : "Recently published";
    }

    private static String safeStr(String s) {
        return s == null ? "" : s;
    }

    private static String urlEnc(String s) {
        try {
            return java.net.URLEncoder.encode(s != null ? s : "", java.nio.charset.StandardCharsets.UTF_8);
        } catch (Exception e) {
            return "";
        }
    }

    private static String esc(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;");
    }

    private static String escJs(String s) {
        return esc(s).replace("'", "\\'");
    }

    private static String sanitizeArticleHtml(String html) {
        if (html == null || html.isBlank()) return "";
        return html
                .replaceAll("(?is)<(script|iframe|object|embed|applet|style|link|meta|base)[^>]*>.*?</\\1>", "")
                .replaceAll("(?is)<(script|iframe|object|embed|applet|style|link|meta|base)[^>]*?/?>", "")
                .replaceAll("(?i)\\son[a-z]+\\s*=\\s*(\"[^\"]*\"|'[^']*'|[^\\s>]+)", "")
                .replaceAll("(?i)(href|src)\\s*=\\s*([\"']?)\\s*(javascript|vbscript|data:text/html):", "$1=$2#blocked:");
    }
}
