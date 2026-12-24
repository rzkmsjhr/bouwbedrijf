# Security Guide

What the starter protects against, how each layer works, and what to configure per deployment.

---

## 1. Settings (env vars)

| Variable | Where | Purpose |
|---|---|---|
| `CMS_PATH` | build **and** runtime | Secret entry path for the CMS on a live site, e.g. `studio-8f3k2q` (8+ URL-safe characters, one segment, with or without a leading `/`). |
| `KEYSTATIC_STORAGE_KIND` | runtime | Must be `github` (or `cloud`) for any live CMS. `local` is refused on production. |
| `PUBLIC_TURNSTILE_SITE_KEY` | build | Cloudflare Turnstile widget key. |
| `TURNSTILE_SECRET_KEY` | runtime (secret) | Turnstile server verification. When unset, verification is skipped (local dev). |
| `BEHEER_WACHTWOORD` | runtime (secret) | Password for `/beheer`. Without it `/beheer` returns 404, except on the dev server. |
| `BEHEER_GITHUB_TOKEN` | runtime (secret) | Lets `/beheer` commit to the client repo. Fine-grained, that one repo only, `Contents: Read and write` and nothing else. The code only writes projects, their photos and `reviews.json` (`isBeheerd()` in `src/lib/beheer/inhoud.ts`). See [`BEHEER.md`](BEHEER.md#saving-to-github). |
| `TRUST_PROXY` | runtime | `true` only behind a reverse proxy or CDN, so rate limits use `X-Forwarded-For` / `CF-Connecting-IP`. |
| `SITE_URL` | build | Also the allowed origin for API requests (CSRF check). Must match the public URL. |

> **Git Bash on Windows** rewrites env values that start with `/` into Windows paths. Write `CMS_PATH=studio-8f3k2q` without the slash there.

---

## 2. CMS on the live site (T11)

Keystatic's admin is hardcoded to `/keystatic` (UI) and `/api/keystatic` (API) and can't be moved. The starter hides it behind a secret entry path instead:

| Mode | When | Behavior |
|---|---|---|
| **open** | Dev server, or staging without `CMS_PATH` | `/keystatic` works directly. |
| **gated** | `CMS_PATH` is set | Visiting `/<CMS_PATH>` sets an `HttpOnly`, `SameSite=Lax` cookie (12 h) and redirects to `/keystatic`. Without the cookie, `/keystatic` and `/api/keystatic/*` return **404**. |
| **disabled** | Production without `CMS_PATH`, or production with `local` storage | Always 404. |

**Turning on the CMS for a live site:**

1. Set `KEYSTATIC_STORAGE_KIND=github` plus `KEYSTATIC_REPO_OWNER` and `KEYSTATIC_REPO_NAME`. Keystatic edits the repo's default branch, so make `staging` the default branch on GitHub. Set up the GitHub App/OAuth credentials (see `.env.example`).
2. Generate a secret path: `node -e "console.log('studio-' + crypto.randomBytes(6).toString('base64url'))"`.
3. Set `CMS_PATH` in the **build and runtime** environment, then redeploy.
4. Send editors `https://client.com/<CMS_PATH>`. Don't link it from the site, `robots.txt`, or the sitemap (the starter does none of these).

**What this is and isn't:** the gate hides the CMS from scanners and shrinks the attack surface. **Authentication** is still Keystatic's GitHub (or Keystatic Cloud) login: only people with write access to the repo can save. If the path leaks, rotate `CMS_PATH` and redeploy. Old cookies stop working because the cookie is an HMAC of the path.

On Copilot-enabled deployments (staging), the header, footer, and 404 CMS links point to the entry path automatically.

---

## 3. API hardening + Turnstile (T12)

Every JSON API route is built with `defineJsonEndpoint()` (`src/lib/security/endpoint.ts`), which enforces in order:

| Check | Failure |
|---|---|
| Feature flag (`enabled`) | 404, so the endpoint looks like it doesn't exist |
| Same origin: `Origin` must equal the request origin or `SITE_URL` (or `Sec-Fetch-Site: same-origin`) | 403 |
| Per-IP rate limit (prompt 10/min, undo 30/min) | 429 + `Retry-After` |
| `Content-Type: application/json`, body ≤ 16 KB (streamed, cap enforced) | 415 / 413 |
| zod schema, strict (unknown keys rejected). Page slugs must match `^[a-z0-9-]+$` | 400 |
| Turnstile token (`turnstileToken`) when `turnstile: true` | 403 |
| Unexpected errors | 500 with a generic message. Details go only to server logs. |

Any other HTTP method returns 405 with `Allow: POST`.

**Fixed in this phase:** the AI endpoints used the request's `page` value directly in a file path, so `{"page":"../../package"}` could overwrite files outside `src/content/pages`. Slugs are now validated in the endpoint and again in `src/lib/history.ts`.

**Adding a new endpoint** (e.g. a contact form):

```ts
// src/pages/api/contact.ts
import { z } from 'astro/zod';
import { defineJsonEndpoint } from '../../lib/security/endpoint';
import { json } from '../../lib/security/http';

export const prerender = false;
export const { POST, ALL } = defineJsonEndpoint({
  name: 'contact',
  rateLimit: { limit: 5, windowMs: 60_000 },
  turnstile: true,
  schema: z.object({ email: z.email(), message: z.string().trim().min(10).max(5000) }),
  async handler({ email, message }) {
    // send the email…
    return json(200, { ok: true });
  },
});
```

In the form, add `<Turnstile />` (`src/components/atoms/Turnstile.astro`), send `turnstileToken: window.turnstile.getResponse()`, and call `window.turnstile.reset()` after each submit.

**Limits:** the rate limiter is in memory, so it works per Node process. With several instances or a serverless host, replace it with a shared store (Redis, Upstash, Cloudflare KV) behind the same `rateLimit()` function.

---

## 4. Security headers (T13)

| Header | Value |
|---|---|
| `Content-Security-Policy` | See below |
| `Strict-Transport-Security` | `max-age=31536000` (production + HTTPS `SITE_URL` only). Add `includeSubDomains; preload` per project once every subdomain is HTTPS. |
| `X-Frame-Options` | `DENY` (and CSP `frame-ancestors 'none'`) |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | camera, microphone, geolocation, payment, usb, browsing-topics all off |
| `Cross-Origin-Opener-Policy` | `same-origin` (`same-origin-allow-popups` on the CMS) |
| `X-Robots-Tag` | `noindex, nofollow` on the CMS |

**CSP for public pages:**

- `script-src 'self'` plus the **SHA-256 hash of each inline script** the build produces, plus only the hosts actually configured (Google Tag Manager, CookieYes, Cloudflare Turnstile). No `'unsafe-inline'` for scripts.
- `style-src 'self' 'unsafe-inline' fonts.googleapis.com`. Inline styles are allowed because the CookieYes banner injects them. Styles can't run code.
- `img-src 'self' data: blob: https:` · `connect-src` limited to the analytics and consent hosts · `frame-src` only Turnstile · `object-src 'none'` · `base-uri 'self'` · `form-action 'self'` · `upgrade-insecure-requests` on production HTTPS.

The **CMS** gets a minimal CSP (`frame-ancestors 'none'; base-uri 'self'; object-src 'none'`) because Keystatic injects scripts and styles at runtime. It's protected by the gate and GitHub auth instead. **API** responses get `default-src 'none'`.

**How they're applied:**

| Response | Mechanism |
|---|---|
| Prerendered pages (production content) | At build time, `src/integrations/static-headers.ts` hashes the inline scripts and writes `dist/_headers.json`. `@astrojs/node` serves it (`staticHeaders: true`). |
| Rendered on request (API, CMS, staging pages, dev) | `src/middleware.ts`. HTML pages are hashed per response. There's no CSP in dev because Vite injects HMR scripts. |

**Adding a third-party script** (chat widget, map, pixel): add its hosts in `src/lib/security/headers.ts` behind an env flag, as GA and CookieYes are. Inline snippets are hashed automatically. Check the browser console for CSP violations after deploying.

**Other hosts:** on Netlify, Vercel, or Cloudflare, or behind Nginx, convert `dist/_headers.json` to that platform's header config, or set the same headers on the proxy.

**Verify:** run [securityheaders.com](https://securityheaders.com) on the deployed URL (target: A). Then open DevTools → Console on home, an inner page, and with the cookie banner open: there should be no CSP violations.

---

## 5. Secrets and repository checks (T16)

**Secret scan before every commit.** `.githooks/pre-commit` runs [gitleaks](https://github.com/gitleaks/gitleaks) on the staged changes and refuses a commit that contains a key, password or token. Turn it on once per clone:

```bash
npm run hooks:install   # git config core.hooksPath .githooks
```

Install gitleaks first (Windows: `winget install --id Gitleaks.Gitleaks`, macOS: `brew install gitleaks`, Linux: the binary from the releases page). Without it, the hook refuses the commit rather than skipping the scan. A false positive: add a `gitleaks:allow` comment on that line. A real secret: move it to `.env` and rotate it if it was ever pushed or shared.

**CI** (`.github/workflows/ci.yml`) runs on every pull request and on pushes to `staging` and `master`:

| Job | What it does |
|---|---|
| `check` | `npm ci`, `npm run check` (astro check), `npm run build`. |
| `secrets` | gitleaks over the whole git history: the backup for clones without the hook. |

**Dependabot** (`.github/dependabot.yml`) opens weekly update pull requests to the default branch (`staging` in client projects): Astro and Keystatic together, other minor and patch updates together, each major update on its own. Read the changelog of a major update before merging.

**Rules for AI agents** are in `AGENTS.md`; `.claude/settings.json` enforces the hard ones for Claude Code: no git writes, no reading or editing `.env` files, no hand edits to `package-lock.json`.

**In a client project:** fill in `.github/CODEOWNERS`, make `staging` the default branch, and protect `staging` and `master` (pull request, 1 approval, status check `check`, no force push).
