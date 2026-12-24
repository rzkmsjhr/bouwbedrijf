# SEO & GEO Guide

What the starter does for search engines and AI answer engines, and what to configure for each client.

---

## 1. Per-deployment settings (env vars)

| Variable | Production | Staging | Purpose |
|---|---|---|---|
| `SITE_URL` | `https://client.com` | `https://staging.client.com` | Canonical URLs, sitemap, robots.txt, llms.txt, JSON-LD. **Required.** Without it the URLs fall back to localhost and no sitemap is built. |
| `SITE_ENV` | `production` | `staging` | Only `production` is indexable. Set it explicitly. When empty, the build counts as production, so staging must set it. |
| `PUBLIC_GA_ID` | `G-…` | *(empty)* | Google Analytics 4. |
| `PUBLIC_COOKIEYES_ID` | site key | *(empty or a test key)* | Consent banner. |
| `PUBLIC_GSC_VERIFICATION` | token | *(empty)* | Search Console HTML-tag verification. |

`SITE_URL` and `SITE_ENV` are baked in at **build** time, so set them in the build environment of the host as well as at runtime.

---

## 2. What is generated

| Output | Source | Notes |
|---|---|---|
| `<title>`, description, canonical, Open Graph, Twitter | `SeoHead.astro` ← page fields | The social image is the page's "Social Share Image", falling back to the site's "Default Social Share Image". |
| `<meta name="robots">` | `SITE_ENV` + page "Hide from search engines" | Staging, dev, the 404 page, and hidden pages get `noindex, nofollow`. |
| JSON-LD `@graph` | `src/lib/seo/json-ld.ts` | Organization, WebSite, WebPage (type from "Page Type"), BreadcrumbList (non-home pages), and FAQPage (when FAQs are filled in). |
| `/sitemap-index.xml` | `@astrojs/sitemap` | Static pages only. Excludes `/keystatic`, `/api`, `404`, and hidden pages. Needs `SITE_URL`. |
| `/robots.txt` | `src/pages/robots.txt.ts` | Production allows everything except the CMS and the API, and links the sitemap. Every other environment disallows everything. |
| `/llms.txt` | `src/lib/seo/llms.ts` | Site summary, contact details, and a link to every indexable page ([llmstxt.org](https://llmstxt.org)). |
| `/llms-full.txt` | same | Every indexable page's content as markdown, for AI answer engines (GEO). |
| Redirects | Keystatic → Settings → Redirects | Real 301/302s served by the Node server. Applied on the next build. |

### JSON-LD safety

Always render structured data with the `<JsonLd data={…} />` atom. It serializes with `serializeJsonLd()`, which escapes `<`, `>`, `&`, U+2028, and U+2029. Without that, a CMS value containing `</script>` could break out of the script tag. Never write `set:html={JSON.stringify(...)}` yourself.

### Adding schema for a new content type

Add a builder to `src/lib/seo/json-ld.ts` (typed with `schema-dts`, for example `Product`, `Event`, `LocalBusiness`, or `Article`). Then pass the node into the page's graph, or render a separate `<JsonLd>`. Test it with the [Rich Results Test](https://search.google.com/test/rich-results).

---

## 3. Analytics & consent setup

The load order is fixed in `src/components/organisms/Analytics.astro`:

1. **Consent Mode v2 defaults.** Everything is denied (`ad_storage`, `analytics_storage`, …).
2. **CookieYes** loads synchronously and updates consent when the visitor chooses.
3. **GA4** (`gtag.js`) loads async. Before consent it sends only cookieless pings.

Steps per client:

1. **CookieYes:** create the site, configure the banner and categories, and turn on **"Support Google Consent Mode (GCM)"**. Copy the ID from the script URL into `PUBLIC_COOKIEYES_ID`.
2. **GA4:** create a web data stream and copy the measurement ID into `PUBLIC_GA_ID`. Don't also install GA through CookieYes or Google Tag Manager, or you'll get double counting.
3. **Verify:** in DevTools → Network, filter for `collect?`. Before you accept, requests carry `gcs=G100` (denied) and no `_ga` cookie is set. After you accept analytics, they carry `gcs=G111`.

GA without CookieYes still runs with consent denied, so it collects cookieless data only. Use a consent banner for full data in the EU/UK.

---

## 4. Search Console

1. Add a **URL-prefix** property for `SITE_URL`, choose **HTML tag**, and copy only the `content` value into `PUBLIC_GSC_VERIFICATION`. Deploy, then click Verify. (A **Domain** property uses DNS verification instead and doesn't need this variable.)
2. Submit `https://client.com/sitemap-index.xml` under **Sitemaps**.
3. When a page is renamed, add a 301 under Keystatic → Redirects so the old URL keeps its ranking.

---

## 5. Launch checklist

- [ ] `SITE_URL` and `SITE_ENV=production` are set in the production build **and** runtime environment.
- [ ] `/robots.txt` on production shows `Allow: /` and the sitemap line. On staging it shows `Disallow: /`.
- [ ] `/sitemap-index.xml` lists every public page and no hidden or CMS URLs.
- [ ] Every page has a unique title (50–60 chars) and description (120–160 chars).
- [ ] "Default Social Share Image" is set (1200×630) and the file exists in `public/`.
- [ ] Site Description, contact details, and Social Profiles are filled in (they feed Organization JSON-LD and llms.txt).
- [ ] The Rich Results Test passes for home and one inner page.
- [ ] The consent banner shows, and GA fires only after consent.
- [ ] The Search Console property is verified and the sitemap submitted.
- [ ] Old URLs from the previous site have 301 redirects.
