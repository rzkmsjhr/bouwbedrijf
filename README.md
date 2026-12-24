# Website Bouwbedrijf A.W. Verberg

Homepage and project pages for a small construction company in Tiel, built on the agency starter: **Astro 7**, **Keystatic CMS** and **Tailwind CSS v4**.

The owner manages projects and Google reviews himself at `/beheer`, in Dutch, on his phone: see [`docs/BEHEER.md`](docs/BEHEER.md).

See it the way staging runs it, including `/beheer`:

```bash
npm install
npm run preview:staging   # http://localhost:4330
```

---

## Agency Documentation Index

| Guide | Description |
|---|---|
| [**AGENCY_STANDARDS.md**](docs/AGENCY_STANDARDS.md) | SOP for 30+ developers: Git branching, staging vs. production, client handoff, and multi-page rules. |
| [**START_FROM_SCRATCH.md**](docs/START_FROM_SCRATCH.md) | How to wipe the demo and build a new client project from scratch (`npm run reset:blank`). |
| [**DESIGN.md**](DESIGN.md) | Design standard: tokens, type scale, atomic component structure, heading and accessibility rules. |
| [**docs/SEO.md**](docs/SEO.md) | SEO and GEO setup: sitemap, robots, JSON-LD, llms.txt, redirects, GA4 + CookieYes consent, Search Console. |
| [**docs/SECURITY.md**](docs/SECURITY.md) | Security: CMS gate on live sites, API hardening, Turnstile, security headers and CSP. |
| [**AGENTS.md**](AGENTS.md) | Rules for AI coding agents working in this repo. |

Full index: [`docs/README.md`](docs/README.md).

---

## All Scripts & Custom Commands

The default package manager is **npm** (`package-lock.json` is the committed lockfile). pnpm also works if you prefer it: `pnpm install` and `pnpm run <script>`. Its lockfile is git-ignored, so commit dependency changes through npm (`npm install <pkg>`) so `package-lock.json` stays the source of truth.

| Command | Purpose | Example / Notes |
|---|---|---|
| `npm run dev` | Starts local Astro dev server with hot reload | Runs on `http://localhost:4321` |
| `npm run build` | Builds the production bundle | Content pages are prerendered to static HTML; only `/api/*` and `/keystatic` run on the `@astrojs/node` server |
| `npm run check` | Type checks the project (`astro check`) | Run before every pull request; CI runs it with the build |
| `npm run hooks:install` | Turns on the gitleaks pre-commit secret scan | Once per clone; needs gitleaks installed (`docs/SECURITY.md`) |
| `npm run preview` | Previews the compiled production build locally | Tests the production build before deployment |
| `npm run preview:staging` | Builds and serves the site in staging mode, with `/beheer` | `npm run preview:staging -- --skip-build` |
| `npm run cloudflare:preview` | Same, in the Cloudflare Workers runtime | Runs on `http://localhost:4340` |
| `npm run cloudflare:deploy` | Puts the preview online on Cloudflare Workers | Asks before it deploys; see [`docs/CLOUDFLARE.md`](docs/CLOUDFLARE.md) |
| `npm run make:section <name>` | **Scaffolds a new modular section** | Generates component + prints the Keystatic and renderer snippets |
| `npm run reset:blank` | **Wipes demo & resets to blank canvas** | Prepares clean boilerplate for a new client project |

---

## Quick Start (For Developers)

### 1. Configure Local Environment
Copy `.env.example` to `.env`. The comments in it explain each setting; local development works without changing any:
```bash
cp .env.example .env
```

### 2. Start Dev Server
```bash
npm run dev
```
Open:
* **Website**: [http://localhost:4321](http://localhost:4321)
* **Keystatic Admin**: [http://localhost:4321/keystatic](http://localhost:4321/keystatic)

---

## The Modular Section Engine

All pages are assembled from modular section blocks stored as JSON in `src/content/pages/*.json`.

### Available Standard Blocks:
* `hero`: The house from the logo with a project photo inside it.
* `projecten`: Photo wall of all projects, newest first, with a filter per type of work.
* `reviews`: Google score and reviews (data in `src/content/settings/reviews.json`).
* `diensten`: Services next to a drawing of a house that lights up the chosen part.
* `over`: The person behind the company.
* `offerte`: Phone number, e-mail address and quote form.
* `tekst`: Plain text block.

### Adding a New Custom Section:
Run the agency scaffolder:
```bash
npm run make:section faq
```
This automatically creates `src/components/sections/FaqSection.astro` and outputs the exact copy-paste snippets for:
1. `keystatic.config.ts` (CMS schema)
2. `src/components/SectionRenderer.astro` (Renderer switch case)

---

## Staging vs. Production Architecture

```
   [ Developers ]                           [ Clients & PMs ]
         |                                          |
  Local / feature/*                         Staging Site (staging.client.com)
  npm run dev                               - Visual Keystatic CMS (/keystatic)
                                            - SITE_ENV="staging"
                                            - Commits content to 'staging' branch
                                                    |
                                                    v
                                        [ Pull Request / Approval ]
                                                    |
                                                    v
                                        Production (client.com)
                                        - Zero CMS scripts loaded
                                        - SITE_ENV="production"
                                        - Edge-fast & 100/100 Web Vitals
```

---

## Instructions for AI Coding Agents

See [`AGENTS.md`](AGENTS.md) — it is the single source of truth for agent rules.
