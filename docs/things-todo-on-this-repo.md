# Boilerplate Setup — Task Backlog

Tasks to turn this repo into the agency's standard starter. Each task has an ID, a goal, concrete steps, and a "Done when" check so it can be picked up and run one at a time.

Status legend: `[ ]` todo · `[~]` in progress · `[x]` done

---

## Decisions to make first

These choices affect several tasks below. Settle them before starting Phase 2.

| # | Question | Affects | Notes |
|---|----------|---------|-------|
| D1 | ✅ **Static + on-demand** (decided 2026-11-24) — Static or SSR output? | T03, T11, T12, T13 | The repo is `output: 'server'` today. "Static" can mean pure static (no Gemini API, no Keystatic on live) **or** static by default with a few on-demand routes (`export const prerender = false`) for `/api/*` and the CMS. The second option is the likely fit. |
| D2 | ✅ **GitHub storage (or Keystatic Cloud) behind a secret entry path** (decided 2026-11-27) — Where does the CMS run on live? | T11 | Keystatic `local` storage writes to disk, so on a live server it has to use `github` storage (or Keystatic Cloud). |
| D3 | ✅ **npm by default, pnpm optional** (decided 2026-11-24; `package-lock.json` is committed, `pnpm-lock.yaml` is ignored) — Package manager: npm or pnpm? | T02 | Both `package-lock.json` and `pnpm-lock.yaml` exist. Keep one. |
| D4 | ⏳ **Open. Built as "either":** `AI_PROVIDER=gemini\|claude`, default `gemini` until decided. Changing the default is one line in `src/lib/ai/index.ts`. Default AI provider: Gemini, Claude, or either? | T14 | Decides whether the provider is chosen per project through an env var. |

---

## Phase 1 — Foundation & repo hygiene

### [x] T01 · Consolidate docs, skills, and notes into a `docs/` folder
- **Goal:** One place for documentation. The root keeps only `README.md` and `AGENTS.md`.
- **Steps:**
  1. Create `docs/` and move `AGENCY_STANDARDS.md`, `GEMINI_PROMPTING_GUIDE.md`, and `START_FROM_SCRATCH.md` into it.
  2. Add `docs/README.md` as an index that links every doc.
  3. Decide where agent skills and notes live (for example `docs/skills/` or `.claude/skills/`) and move them there.
  4. Fix every link to the moved files in `README.md` and `AGENTS.md`.
  5. Remove the duplicated sections in `README.md`, `AGENTS.md`, and `AGENCY_STANDARDS.md`. Each topic gets one source of truth.
- **Done when:** The root has no stray `.md` files except README and AGENTS, and no link is broken.
- **Result:** Done. Skills go in `.claude/skills/` and notes in `docs/notes/`. This backlog moved to `docs/`.

### [x] T02 · `.gitignore` and dev-only artifacts
- **Goal:** Keep dev and test output out of Git.
- **Steps:**
  1. Ignore Playwright output: `test-results/`, `playwright-report/`, `blob-report/`, `playwright/.cache/`.
  2. Ignore editor and OS files: `.vscode/*` (keep `extensions.json`), `Thumbs.db`.
  3. Ignore every `.env.*` file except `.env.example`, and add `.env.example` with all required keys.
  4. Settle D3: npm is the default (`package-lock.json` committed). pnpm is optional: `pnpm-lock.yaml` is git-ignored and `pnpm-workspace.yaml` is kept for its settings.
  5. Decide whether `src/content/pages/.history/` (the AI undo stack) should be ignored or committed.
- **Done when:** `git status` is clean after `dev`, `build`, and a Playwright run.
- **Result:** Done. `.history/` (the AI undo stack) stays ignored and local only. `.env.example` already existed.

### [x] T03 · Make Astro output static
- **Depends on:** D1
- **Steps:**
  1. Set `output: 'static'` in `astro.config.mjs`. Keep the node adapter only if on-demand routes remain.
  2. Add `export const prerender = false` to `src/pages/api/gemini/*.ts` and to any other route that has to stay dynamic.
  3. Make `[...slug].astro` export `getStaticPaths()` built from `src/content/pages/*.json`.
  4. Make the build check fail if a page that should be static gets rendered on demand.
- **Done when:** `npm run build` writes prerendered HTML for every content page into `dist/client`, and only the API and CMS routes are on-demand.

---

## Phase 2 — Architecture & design standards

### [x] T04 · Atomic design component structure
- **Steps:**
  1. Restructure `src/components/` into `atoms/` (Button, Heading, Badge, Icon), `molecules/` (Card, NavItem, StatItem), `organisms/` (Header, Footer, AiAssistantBar), and `sections/`, which are page-level blocks built from organisms.
  2. Pull the repeated markup out of the existing `sections/*.astro` files into atoms and molecules.
  3. Update `scripts/make-section.mjs` so new sections are scaffolded with atoms and molecules.
  4. Document the rules in `docs/` and `AGENTS.md`: what belongs at each level and the import direction (a level imports only from lower levels).
- **Done when:** No section has hand-written button or heading styles, and the scaffolder follows the new structure.
- **Result:** Done. Atoms: Button, Heading, Text, Eyebrow, Badge, StatusDot, LogoMark, Container, Section. Molecules: SectionHeader, CtaGroup, Card, StatItem, LabeledValue, Brand. Organisms: Header, Footer, AiAssistantBar. `SectionRenderer.astro` stays at `src/components/` because the 3-place registration contract points there. Footer column titles changed from `<h4>` to `<p>`, and the `/keystatic` links in the footer and on the 404 page now show only when Copilot is enabled.

### [x] T05 · Design standard — `/design.md`
- **Steps:**
  1. Write `DESIGN.md` (or `docs/design.md`) covering design tokens (color, type scale, spacing, radius, shadow), breakpoints, component usage, accessibility rules, and do and don't examples.
  2. Map the tokens to Tailwind v4 `@theme` in `src/styles/global.css` so the doc and the code match.
  3. Reference `DESIGN.md` from `AGENTS.md` so AI agents follow it.
- **Done when:** Every color and font used in the components comes from a token that `DESIGN.md` defines.
- **Result:** Done. `DESIGN.md` is at the repo root. The default Tailwind palette is disabled (`--color-*: initial`), so non-token colors generate no CSS. The token scales use the same values as before (neutral = slate, brand = indigo, success = emerald, warning = amber, danger = rose), so the site looks the same.

---

## Phase 3 — SEO & GEO

### [x] T06 · Sitemap & robots
- **Steps:**
  1. Add `@astrojs/sitemap` and set `site` in `astro.config.mjs` from an env var.
  2. Exclude `/keystatic`, `/api/*`, and `404` from the sitemap.
  3. Add `src/pages/robots.txt.ts` that points to the sitemap and disallows the CMS and the API. On staging it should disallow everything.
- **Done when:** `dist` contains `sitemap-index.xml` and a correct `robots.txt` for each environment.
- **Result:** Done. Pages marked "Hide from search engines" are also left out of the sitemap. Staging and dev also get `<meta name="robots" content="noindex">`. The environment comes from `SITE_ENV`, or is inferred from `ENABLE_AI_COPILOT` when that isn't set.

### [x] T07 · Structured data (JSON-LD) with safe escaping
- **Steps:**
  1. Add a `<JsonLd data={...} />` component that serializes with `JSON.stringify` and escapes `<`, `>`, `&`, U+2028, and U+2029. This prevents `</script>` injection from CMS content.
  2. Add typed schema builders for `Organization`, `WebSite`, `WebPage`, `BreadcrumbList`, and `FAQPage` (for example with `schema-dts` types).
  3. Add optional per-page schema fields to the Keystatic page schema.
- **Done when:** Pages pass the Google Rich Results Test, and a CMS value containing `</script>` renders harmlessly.
- **Result:** Done. `src/lib/seo/json-ld.ts` + `atoms/JsonLd.astro`, and every page outputs a single `@graph`. The escaping was checked with a FAQ answer containing `</script><script>…`. Still to do: run the Rich Results Test on a real deployment.

### [x] T08 · Redirects
- **Steps:**
  1. Add a `redirects` singleton (from, to, 301/302) to Keystatic, stored as JSON.
  2. Feed it into Astro's `redirects` config at build time.
- **Done when:** A redirect added in the CMS works after a rebuild.
- **Result:** Done. The Node server returns a real 301 (checked with `/old-contact` → `/contact`, a sample rule). A host without the Node server would need host-level redirects.

### [x] T09 · `llms.txt` (GEO)
- **Steps:**
  1. Generate `/llms.txt` at build time from the page JSON: site summary and a link to each page with a one-line description.
  2. Optionally add `/llms-full.txt` with the page content as markdown.
- **Done when:** `/llms.txt` is served and matches the current pages.
- **Result:** Done. Both `/llms.txt` and `/llms-full.txt` are included. The section-to-markdown conversion is generic, so new sections are picked up automatically.

### [x] T10 · Analytics, Search Console & cookie consent
- **Steps:**
  1. Add CookieYes banner script through an env var (`PUBLIC_COOKIEYES_ID`).
  2. Add GA4 (`PUBLIC_GA_ID`) with Google Consent Mode v2. The default is denied, and CookieYes updates consent.
  3. Add a Google Search Console verification meta tag (`PUBLIC_GSC_VERIFICATION`).
  4. Load none of these when the env vars are empty (local and staging).
- **Done when:** GA sends no hits before consent, sends hits after accepting, and GSC verification succeeds.
- **Result:** Implemented, and the tag order was checked in the build output. The consent flow and GSC verification need real IDs on a deployed site to confirm (steps in `docs/SEO.md`).

---

## Phase 4 — Security

### [x] T11 · Enable CMS on live under a custom path
- **Depends on:** D1, D2
- **Steps:**
  1. Switch Keystatic storage to `github` mode on live. Repo and branch come from env vars, guarded for the browser as `AGENTS.md` requires.
  2. Serve the admin UI from a non-default path such as `/studio-<random>`, using a middleware rewrite or a custom route. Block or 404 the default `/keystatic`.
  3. Exclude the path from the sitemap and from robots.
- **Done when:** Editors can log in and commit from live, and `/keystatic` returns 404.
- **Result:** Done. Keystatic can't change its own path, so it stays at `/keystatic` behind a gate. Visiting `CMS_PATH` sets an HMAC cookie. Without it, `/keystatic` and `/api/keystatic` return 404. Production with `local` storage or without `CMS_PATH` is always 404. Checked on a local production server. Still to do: a GitHub login on a real deployment.

### [x] T12 · API endpoint hardening + Turnstile
- **Steps:**
  1. Validate every `/api/*` request body with a schema (zod). Reject unknown fields and oversized payloads.
  2. Allow only the methods each endpoint needs, check `Origin`, and protect against CSRF.
  3. Rate-limit per IP (in memory or a KV store) and return generic error messages.
  4. Add Cloudflare Turnstile to forms and to the AI prompt bar, and verify the token server-side.
  5. Return 404 for the AI endpoints when `ENABLE_AI_COPILOT=false`.
- **Done when:** Requests with a bad method, a bad origin, a missing Turnstile token, or an invalid body are rejected with no stack traces.
- **Result:** Done, and all cases were tested (405/403/415/413/400/429). Also fixed a path traversal: the `page` slug could write files outside `src/content/pages`.

### [x] T13 · Security headers
- **Steps:**
  1. Set the headers in middleware for SSR, and in `public/_headers` or the host config for static output: `Content-Security-Policy` (nonce or hash based; allow GA, CookieYes, Turnstile, and Google Fonts), `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `X-Frame-Options` / `frame-ancestors`.
  2. Give `/keystatic` and the studio path a separate, looser CSP if they need one.
- **Done when:** securityheaders.com gives an A, and the browser console shows no CSP violations.
- **Result:** Implemented: hash-based script CSP, served from `_headers.json` for prerendered pages and from the middleware otherwise. The headers were checked with curl. Still to do: the securityheaders.com scan and a browser console check on a real deployment with GA, CookieYes, and Turnstile.

---

## Phase 5 — AI & build

### [x] T14 · Add Claude as an AI agent (alongside Gemini)
> The AI Copilot (browser bar, API routes, `ai:*` scripts, both providers) was removed from this project on 2026-12-24. The notes on it in this backlog are history.

- **Depends on:** D4
- **Steps:**
  1. Put `src/lib/gemini.ts` behind a provider interface (`src/lib/ai/`) with `gemini` and `claude` implementations, using `@anthropic-ai/sdk`.
  2. Select the provider with `AI_PROVIDER=gemini|claude`, and read the keys from `GEMINI_API_KEY` and `ANTHROPIC_API_KEY`.
  3. Update the CLI scripts (`ai:prompt`, `ai:status`, `ai:list`) and the API routes to use the provider layer.
  4. Keep the section-schema prompt shared so both providers generate valid sections.
  5. Update the docs and `AGENTS.md`. The "register in 3 places" rule now points to the shared prompt.
- **Done when:** `AI_PROVIDER=claude npm run ai:prompt "..."` edits a page correctly and the undo stack works.
- **Result:** `src/lib/ai/` (`env`, `prompt`, `gemini`, `claude`, `index`). Claude uses `@anthropic-ai/sdk` with `claude-opus-5-5` (`CLAUDE_MODEL`, `CLAUDE_EFFORT`), streaming, and server-side refusal fallback. Replies are validated (known section types, `value` objects) before anything is written. Endpoints moved to `/api/ai/*`; the CLI is `scripts/ai-assistant.mjs` and imports the same TS layer, with `--provider` and `--undo` (shared undo stack). Tested: provider selection, error paths, parsing and validation with a stub, the CLI undo, and the Claude request reaching the API (401 with a dummy key). **Not tested:** a real Claude or Gemini edit, because no API key was available. Run `AI_PROVIDER=claude npm run ai:status`, then one prompt, once a key is set.

### [x] T15 · Obfuscate Tailwind class names in production
- **Steps:**
  1. Evaluate the options: a post-build class-mangling plugin, or a custom Vite plugin that rewrites class names in the HTML and CSS output.
  2. Enable it only for `npm run build`. Dev keeps readable class names.
  3. Make sure classes that are built dynamically (from CMS data or `class:list`) are not broken.
- **Done when:** Production HTML and CSS use short mangled class names, and the visual output is identical to the build without obfuscation.
- **Result:** `src/integrations/obfuscate-classes.ts`, a post-build step (`astro:build:done`). It renames a class only if the class is in the HTML, styled by our CSS, and not mentioned in any script. Scripts are never edited, so CSP hashes stay valid. It turns itself off when any content page renders on request (staging), and `OBFUSCATE_CLASSES=false` disables it. On the demo: 208 classes renamed, HTML+CSS 75.3 → 58.1 KB. Reversing the mapping reproduces the unobfuscated build byte-for-byte. The map is written to `dist/class-map.json`, which is not served.
- **Update:** The renaming now uses the `tailwindcss-obfuscator` package (its HTML and PostCSS transformers, with the options in `astro.config.mjs`: no prefix, random 4-character names, `content` globs, and `exclude` for `prose*`, `not-prose`, `note-content` and `cky-*`), still in the same post-build step with the same safety rules. Its Vite plugin isn't used because it renames classes before `cn()` / tailwind-merge sees them. Variants moved to `cva` + `cn()` (`src/lib/cn.ts`).

---

## Phase 6 — Repository standard

### [x] T16 · CI, secret scanning, Dependabot and repo rules
- **Goal:** The starter meets the Made project standard that `starter-next-medusa` already follows, so every project copied from it has the same safety net.
- **Steps:**
  1. CI with jobs `check` (`npm run check`: astro check, then the build) and `secrets` (gitleaks over the history).
  2. gitleaks pre-commit hook (`.githooks/`, `npm run hooks:install`) and `.gitleaks.toml`.
  3. Dependabot, PR template, CODEOWNERS (commented until a project fills in its lead).
  4. `CLAUDE.md` (`@AGENTS.md`) and `.claude/settings.json` deny list: git writes, `.env` files, hand edits to the lockfile.
  5. `.editorconfig`, `.gitattributes` (LF), `.nvmrc`.
- **Done when:** `npm run check` and `npm run build` pass, and CI is green on a pull request.
- **Result:** Done. `astro check` found one error: `keystatic.config.ts` passed a `branch` option that Keystatic's GitHub storage doesn't have, so `KEYSTATIC_BRANCH` never did anything. Removed; Keystatic edits the repo's default branch, which is `staging` in client projects.

---

## Suggested order

`D1–D4` → `T02` → `T01` → `T03` → `T05` → `T04` → `T06–T10` → `T12` → `T13` → `T11` → `T14` → `T15` → `T16`

---

<details>
<summary>Original notes (raw)</summary>

```
tidy up the document md skill or notes in a folder
use atomic design for component
llms txt
seo geo (pastikan sitemap proper, google analytic, google search console pakai cookieyes) redirection, json-ld escaping. json scheme
security (endpoint hardening, turnstile)
hidupin content management di live dengan ganti path
design standar /design.md
git ignore, skip playwright atau dev modenya
obs tailwind class production
tambah agent dengan claude alih alih cuma gemini
security header
pastikan astro outputnya static
```
</details>
