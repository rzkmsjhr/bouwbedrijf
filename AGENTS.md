# AI Coding Agent Instructions & Architecture Guide

## Project Overview
This repository is an agency standard starter for client websites using **Astro 7 (static output, Node adapter for on-demand routes)**, **Keystatic CMS (Git-backed)**, **Tailwind CSS v4**, and an **AI Copilot** (Google Gemini or Anthropic Claude, chosen with `AI_PROVIDER`).

---

## Custom Commands
Default package manager is **npm**; `package-lock.json` is the only committed lockfile. Developers may use pnpm locally (`pnpm-lock.yaml` is git-ignored, `pnpm-workspace.yaml` holds pnpm settings). When adding or removing dependencies, always use npm so `package-lock.json` stays in sync. Always use these standardized project scripts:

```bash
npm run dev                    # Start local development server (port 4321)
npm run build                  # Production build verification (@astrojs/node)
npm run check                  # Type check (astro check); CI runs it with the build
npm run hooks:install          # Turn on the gitleaks pre-commit secret scan (once per clone)
npm run preview                # Preview production build locally
npm run preview:staging        # Build and serve locally in staging mode, with /beheer
npm run make:section <name>    # Scaffold a new modular section component + print schema integrations
npm run reset:blank            # Wipe agency demo content & reset to blank canvas
npm run ai:prompt "<prompt>"   # Prompt the AI provider to reorder/modify content and layout
npm run ai:status              # Verify the AI provider's key & active model
npm run ai:list                # List all pages and their active sections
```

---

## Core Architecture Rules for AI Agents

1. **Zero Database Architecture**:
   - Do NOT introduce or configure SQL/NoSQL databases (Prisma, Drizzle, PostgreSQL, SQLite).
   - Content is stored strictly as Git-backed JSON in `src/content/pages/*.json` and managed via Keystatic CMS at `/keystatic`.

2. **Section Component Contract**:
   - Modular section blocks live in `src/components/sections/`.
   - Each section block must be registered in three places:
     1. `keystatic.config.ts` (inside `sections: fields.blocks`)
     2. `src/components/SectionRenderer.astro` (mapped to its Astro component)
     3. `src/lib/ai/prompt.ts` (`SECTION_TYPES` + the shared system prompt, so every AI provider can generate it)
   - To add a section, run: `npm run make:section <name>`.

3. **Keystatic Browser Safety**:
   - `keystatic.config.ts` is imported into client-side browser bundles for `/keystatic`.
   - Never reference bare `process.env` directly in `keystatic.config.ts`. Always use browser-safe guards (`typeof process !== 'undefined'`).

4. **Multi-Page AI Scoping & Undo Stack**:
   - Pages use `<Layout pageSlug="<slug>">`.
   - When the AI Copilot modifies page content (browser bar or CLI), full snapshots are pushed to `src/content/pages/.history/<slug>-history.json`.
   - The in-browser undo bar pops from this stack, providing unlimited multi-step undo.

5. **Staging vs. Production**:
   - `ENABLE_AI_COPILOT="false"` on production (hides AI bar and CMS links from live visitors).
   - `ENABLE_AI_COPILOT="true"` on staging and dev.

6. **Rendering Mode (static by default)**:
   - `astro.config.mjs` uses `output: 'static'` with the `@astrojs/node` adapter.
   - Content pages (`index.astro`, `[...slug].astro`, `projecten/[slug].astro`) and resized photos are prerendered at build time from `src/content/pages/*.json`. Content changes on production go live on the next build.
   - Only routes that must run per request opt out with `export const prerender = false` (`/api/*`, Keystatic's injected `/keystatic` and `/api/keystatic`). Do not add `prerender = false` to content pages.
   - When `SITE_ENV="staging"` or `ENABLE_AI_COPILOT="true"` at build time, they are switched to on-demand rendering automatically so `/beheer`, Copilot and Keystatic edits show without a rebuild.

7. **Projects, photos and `/beheer`** (full guide in `docs/BEHEER.md`):
   - Projects are `src/content/projecten/<slug>.json` (Keystatic collection `projecten`, schema in `src/lib/cms/projecten-schema.ts`). Read them only through `src/lib/projecten.ts`, which sorts newest first.
   - The owner edits projects and reviews at `/beheer`, a Dutch, phone-first screen that writes the same JSON files Keystatic reads. If you change a project or review field, change the Keystatic schema, `src/lib/beheer/opslag.ts`, the API route and the form together.
   - On production every save is a commit through the GitHub API (`src/lib/beheer/github.ts`), and the host rebuilds. All writes go through `wijzig()` in `opslag.ts`, never straight to disk. Call `haalLaatsteStand()` before a `/beheer` page reads content.
   - Originals live in `src/content/fotos/`. Pages show resized versions from `/fotos/<width>/…` through the `Foto` atom. Never link to an original.
   - Every text a visitor or the owner sees is Dutch. Never invent projects, reviews, numbers, guarantees or certificates, and never add a street address.

8. **Page Content Mutations**:
   - To change page structure or copy programmatically, edit `src/content/pages/<slug>.json` directly or use `npm run ai:prompt` (`scripts/ai-assistant.mjs`).
   - Never break the `discriminant` / `value` structure expected by `SectionRenderer.astro`.

9. **Design Standard & Atomic Components** (full rules in `DESIGN.md`, read it before UI work):
   - Components are split into `atoms/` → `molecules/` → `organisms/` and `sections/`. A level imports only from the levels below it.
   - Build sections from atoms and molecules (`Section`, `Heading`, `Text`, `Button`, `Foto`, `Veld`…). Don't hand-write button, heading, or card styles in a section. Add a variant to the atom instead.
   - Variants are defined with `cva()` and classes joined with `cn()` (tailwind-merge), both from `src/lib/cn.ts`. A component's `class` prop goes last in `cn()` so it wins conflicts.
   - Colors come from tokens only: `neutral-*`, `brand-*`, `success-*`, `warning-*`, `danger-*`, `white`, `black`. The default Tailwind palette (`slate`, `indigo`…) is disabled and generates no CSS.
   - One `<h1>` per page and no skipped heading levels. Header, footer, and widget titles are `<p>`, not headings.
   - Keep purposeful typography, real contrast, concrete copy, and clean whitespace. Avoid generic AI placeholder copy.
   - Production builds rename Tailwind classes with `tailwindcss-obfuscator`, after rendering (`src/integrations/obfuscate-classes.ts`). Don't switch to its Vite plugin: it renames classes before `cn()` merges them. Never select elements by Tailwind class in CSS or JS. Use `id` or `data-*` attributes.

10. **SEO & Structured Data** (full guide in `docs/SEO.md`):
   - All head tags come from `<Layout>` → `organisms/SeoHead.astro`. Pages pass SEO props (`pageSeoProps(page)` for Keystatic pages) and their `pageSlug`. Don't add `<title>` or `<meta>` tags anywhere else.
   - Render structured data only with the `<JsonLd>` atom (escapes `</script>`). Add new schema builders to `src/lib/seo/json-ld.ts`.
   - Only `SITE_ENV=production` is indexable. Never weaken the staging `noindex` or the disallow-all `robots.txt`.
   - Analytics and consent (GA4 + CookieYes + Consent Mode v2) live only in `organisms/Analytics.astro`, which must stay first in `<head>`. Don't add tracking scripts elsewhere.
   - Redirects are content (`src/content/settings/redirects.json`, edited in Keystatic), not code.
   - Env vars are typed in `astro.config.mjs` (`env.schema`). Read new ones from `astro:env/server` or `astro:env/client`.

11. **Security** (full guide in `docs/SECURITY.md`):
   - Every JSON API route uses `defineJsonEndpoint()` from `src/lib/security/endpoint.ts` (origin check, rate limit, size cap, strict zod schema, optional Turnstile, generic errors). Never hand-roll `export const POST`.
   - Never build a filesystem path from request input without a strict schema (`slugSchema`).
   - Never return `error.message` or stack traces to clients. Throw `HttpError` with a safe message.
   - Security headers and CSP come from `src/lib/security/headers.ts`, via the middleware (on-demand) and `_headers.json` (prerendered). Don't set them elsewhere. A new third-party script needs its hosts added there behind an env flag. Never add `'unsafe-inline'` or `'unsafe-eval'` to `script-src` for public pages.
   - Keystatic stays at `/keystatic` behind the CMS gate (`src/lib/security/cms.ts`). Never link to `/keystatic` directly. Use `cmsEntryPath()`.

12. **AI Providers**:
   - All model calls go through `src/lib/ai/` (`getAiProvider()`, `modifyPage()`, `generateNewPage()`). Don't import `@google/genai` or `@anthropic-ai/sdk` anywhere else.
   - `AI_PROVIDER=gemini|claude` (default `gemini`). Claude: `ANTHROPIC_API_KEY`, `CLAUDE_MODEL` (default `claude-opus-5-5`), `CLAUDE_EFFORT`.
   - The section schemas live once, in `src/lib/ai/prompt.ts`. Replies with unknown section types are rejected before anything is written.
   - Copilot endpoints are `/api/ai/prompt` and `/api/ai/undo`.

13. **Docs Location**:
   - All long-form docs live in `docs/` (index: `docs/README.md`). The repo root keeps only `README.md`, `AGENTS.md`, and `DESIGN.md`.

14. **Git Commits**:
   - Never commit on your own. Only commit when a developer explicitly asks for it in the current request. Finishing a task, a phase, or a passing build is not a request to commit.
   - The same applies to `git push`, opening PRs, amending, and rebasing.
   - Commit messages carry no `Co-Authored-By:` trailer and no other AI attribution line (no "Generated with…"). The developer who asked for the commit is the author.

---

## Astro Documentation & Guides
- [Adding pages and dynamic routes](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Keystatic Documentation](https://keystatic.com/docs)
