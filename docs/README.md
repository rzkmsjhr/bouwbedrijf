# Documentation Index

| Doc | What it covers |
|---|---|
| [`../README.md`](../README.md) | Project overview, quick start, and the full command list. |
| [`../AGENTS.md`](../AGENTS.md) | Rules for AI coding agents (Claude Code, Cursor, Copilot, and others). The single source of truth for agent behaviour. |
| [`../DESIGN.md`](../DESIGN.md) | Design standard: tokens, type scale, atomic components, heading and accessibility rules. |
| [`SEO.md`](SEO.md) | SEO and GEO: env vars, sitemap, robots, JSON-LD, llms.txt, redirects, GA4, CookieYes, Search Console, launch checklist. |
| [`BEHEER.md`](BEHEER.md) | Projects and reviews: how the owner manages them at `/beheer`, how photos are stored, and how changes are saved to GitHub. |
| [`SECURITY.md`](SECURITY.md) | Security: CMS gate on live sites, API hardening, Turnstile, security headers and CSP, secret scanning and CI. |
| [`AGENCY_STANDARDS.md`](AGENCY_STANDARDS.md) | Team SOP: Git branching, staging vs. production, the section workflow, multi-page rules, and client handoff. |
| [`START_FROM_SCRATCH.md`](START_FROM_SCRATCH.md) | Wiping the demo content and starting a new client project. |
| [`GEMINI_PROMPTING_GUIDE.md`](GEMINI_PROMPTING_GUIDE.md) | Prompting the AI Copilot, section schemas, and sample prompts. |
| [`things-todo-on-this-repo.md`](things-todo-on-this-repo.md) | Boilerplate setup backlog (tasks T01–T16). |

## Where to put new material

- **Guides and SOPs:** `docs/<TOPIC>.md`. Add a row to this table.
- **Agent skills:** `.claude/skills/<skill-name>/SKILL.md`. This is where Claude Code discovers project skills.
- **Working notes and drafts:** `docs/notes/`. Promote a note to a proper doc once it stabilises.
