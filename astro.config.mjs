// @ts-check
import fs from 'node:fs';
import { defineConfig, envField } from 'astro/config';
import react from '@astrojs/react';
import keystatic from '@keystatic/astro';
import cloudflare from '@astrojs/cloudflare';
import node from '@astrojs/node';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { vingerafdruk } from './src/lib/beheer/inhoud';
import { schijf } from './src/lib/schijf/node';
import cloudflareInhoud from './src/integrations/cloudflare';
import staticSecurityHeaders from './src/integrations/static-headers.ts';
import obfuscateClasses from './src/integrations/obfuscate-classes.ts';

// Read .env (Node >= 20.12). Real environment variables take precedence.
try {
  process.loadEnvFile();
} catch {
  // no .env file
}
// Staging renders content per request, so a project added in /beheer shows at once.
const contentOnDemand = process.env.SITE_ENV === 'staging';
// Set by scripts/cloudflare.mjs. The dev server and every other build run on Node (docs/CLOUDFLARE.md).
const opCloudflare = process.env.DEPLOY_TARGET === 'cloudflare';
// Local storage writes to a disk, which a Worker doesn't have, so the CMS only goes along with GitHub or Cloud.
const metKeystatic = !opCloudflare || ['github', 'cloud'].includes(process.env.KEYSTATIC_STORAGE_KIND ?? '');

// Public origin of the deployment, e.g. https://client.com. Used for canonical
// URLs, the sitemap, robots.txt, llms.txt and JSON-LD.
const siteUrl = process.env.SITE_URL?.trim() || undefined;
if (!siteUrl) {
  console.warn('[agency] SITE_URL is not set: canonical URLs fall back to localhost and no sitemap is generated.');
}

// Same rule as src/lib/site.ts getSiteEnv(), evaluated at build time.
const isProductionBuild = (process.env.SITE_ENV || 'production') === 'production';

/**
 * Registers the secret CMS entry path (CMS_PATH, e.g. /studio-8f3k2q) as an exact
 * on-demand route. Keystatic itself stays at /keystatic, where the middleware hides
 * it until the visitor has come through this path. See docs/SECURITY.md.
 * @returns {import('astro').AstroIntegration}
 */
const cmsGateRoute = () => ({
  name: 'agency:cms-gate',
  hooks: {
    'astro:config:setup': ({ injectRoute, logger }) => {
      const raw = process.env.CMS_PATH?.trim();
      if (!raw) return;
      const pattern = '/' + raw.replace(/^\/+|\/+$/g, '');
      if (!/^\/[A-Za-z0-9._~-]{8,}$/.test(pattern) || /^\/(keystatic|api|_astro|_image)/.test(pattern)) {
        logger.error('CMS_PATH must be one URL-safe path segment of 8+ characters, e.g. /studio-8f3k2q. Ignoring it.');
        return;
      }
      injectRoute({ pattern, entrypoint: './src/integrations/cms-gate-endpoint.ts', prerender: false });
    },
  },
});

// Pages built from src/content (pages, projects) and the resized photos they use.
const CONTENT_ROUTES = new Set([
  'src/pages/index.astro',
  'src/pages/[...slug].astro',
  'src/pages/projecten/[slug].astro',
  'src/pages/fotos/[...pad].ts',
]);

/**
 * Static by default. On staging (SITE_ENV=staging), render the content pages on demand
 * instead, so /beheer and Keystatic edits show without a rebuild.
 * @returns {import('astro').AstroIntegration}
 */
const contentRenderMode = () => ({
  name: 'agency:content-render-mode',
  hooks: {
    'astro:route:setup': ({ route }) => {
      // On Cloudflare the photos are resized by the build step in src/integrations/cloudflare.ts.
      const fotos = opCloudflare && route.component === 'src/pages/fotos/[...pad].ts';
      if (fotos || (contentOnDemand && CONTENT_ROUTES.has(route.component))) {
        route.prerender = false;
      }
    },
  },
});

/**
 * Bakes a fingerprint of the projects and reviews into a static build, so /beheer can tell the
 * owner whether a saved change is on the site yet (staatLive() in src/lib/beheer/opslag.ts).
 * Empty where content renders on request: changes are live at once there.
 * @returns {import('astro').AstroIntegration}
 */
const beheerFingerprint = () => ({
  name: 'agency:beheer-fingerprint',
  hooks: {
    'astro:config:setup': async ({ command, updateConfig }) => {
      const stand = command === 'build' && !contentOnDemand ? vingerafdruk(await schijf.inhoud()) : '';
      updateConfig({ vite: { define: { __BEHEER_STAND__: JSON.stringify(stand) } } });
    },
  },
});

/**
 * Redirects managed in Keystatic (Settings → Redirects), stored in
 * src/content/settings/redirects.json. Applied at build time.
 * @returns {Record<string, { status: 301 | 302 | 307 | 308; destination: string }>}
 */
function loadRedirects() {
  const file = new URL('./src/content/settings/redirects.json', import.meta.url);
  if (!fs.existsSync(file)) return {};
  /** @type {{ rules?: Array<{ from?: string; to?: string; permanent?: boolean }> }} */
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  /** @type {Record<string, { status: 301 | 302; destination: string }>} */
  const redirects = {};
  for (const rule of data.rules ?? []) {
    const from = rule.from?.trim();
    const to = rule.to?.trim();
    if (!from?.startsWith('/') || !to || from === to) {
      console.warn(`[agency] Skipping invalid redirect: ${JSON.stringify(rule)}`);
      continue;
    }
    redirects[from] = { status: rule.permanent === false ? 302 : 301, destination: to };
  }
  return redirects;
}

/**
 * Pages ticked "Hide from search engines" in Keystatic. They are left out of the sitemap.
 * @returns {Set<string>} URL paths such as "/thank-you"
 */
function loadNoindexPaths() {
  const dir = new URL('./src/content/pages/', import.meta.url);
  const paths = new Set();
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith('.json')) continue;
    const page = JSON.parse(fs.readFileSync(new URL(file, dir), 'utf8'));
    if (page.seo?.noindex) {
      const slug = file.replace(/\.json$/, '');
      paths.add(slug === 'home' ? '/' : `/${slug}`);
    }
  }
  return paths;
}
const noindexPaths = loadNoindexPaths();

// https://astro.build/config
export default defineConfig({
  site: siteUrl,
  // Prerender everything by default. Routes that need a server
  // (/api/*, /keystatic) opt out with `export const prerender = false`.
  output: 'static',
  adapter: opCloudflare
    ? cloudflare({ imageService: 'passthrough' })
    : node({
        mode: 'standalone',
        // Serve the security headers from dist/_headers.json for prerendered pages.
        staticHeaders: true,
      }),
  // Next to dist/, so a Cloudflare build doesn't replace the one `npm run preview` serves.
  ...(opCloudflare && { outDir: './dist-cloudflare', session: /** @type {const} */ (false) }),
  redirects: loadRedirects(),
  integrations: [
    ...(metKeystatic ? [react(), keystatic()] : []),
    ...(opCloudflare ? [cloudflareInhoud()] : []),
    contentRenderMode(),
    beheerFingerprint(),
    cmsGateRoute(),
    // T15: short class names in production builds. Runs before the headers step;
    // it never changes scripts, so CSP hashes are unaffected. OBFUSCATE_CLASSES=false turns it off.
    obfuscateClasses({
      enabled: !contentOnDemand && process.env.OBFUSCATE_CLASSES !== 'false',
      // tailwindcss-obfuscator options (applied after rendering, see the integration).
      obfuscator: {
        prefix: '',
        randomLength: 4,
        content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
        // prose: typography plugin · note-content: CMS note blocks · cky-: CookieYes banner
        exclude: [/^prose/, /^not-prose/, /^note-content/, /^cky-/],
      },
    }),
    staticSecurityHeaders({ production: isProductionBuild, https: !!siteUrl?.startsWith('https:'), cloudflare: opCloudflare }),
    sitemap({
      filter: (page) => {
        const path = new URL(page).pathname.replace(/\/$/, '') || '/';
        return !/^\/(keystatic|api|beheer|fotos)(\/|$)|^\/404$/.test(path) && !noindexPaths.has(path);
      },
    }),
  ],
  env: {
    // Typed, validated environment variables. Import them from 'astro:env/server'
    // or 'astro:env/client'. All are optional, and features switch off when unset.
    schema: {
      SITE_URL: envField.string({ context: 'server', access: 'public', optional: true, url: true }),
      SITE_ENV: envField.enum({
        context: 'server',
        access: 'public',
        optional: true,
        values: ['production', 'staging', 'development'],
      }),
      PUBLIC_GA_ID: envField.string({ context: 'client', access: 'public', optional: true, startsWith: 'G-' }),
      PUBLIC_COOKIEYES_ID: envField.string({ context: 'client', access: 'public', optional: true }),
      PUBLIC_GSC_VERIFICATION: envField.string({ context: 'client', access: 'public', optional: true }),
      // Security (see docs/SECURITY.md)
      CMS_PATH: envField.string({ context: 'server', access: 'secret', optional: true }),
      PUBLIC_TURNSTILE_SITE_KEY: envField.string({ context: 'client', access: 'public', optional: true }),
      // Wachtwoord van de eigenaar voor /beheer (docs/BEHEER.md)
      BEHEER_WACHTWOORD: envField.string({ context: 'server', access: 'secret', optional: true }),
      // /beheer slaat op in deze repo en branch (docs/BEHEER.md)
      BEHEER_GITHUB_REPO: envField.string({ context: 'server', access: 'secret', optional: true }),
      BEHEER_GITHUB_BRANCH: envField.string({ context: 'server', access: 'secret', optional: true }),
      BEHEER_GITHUB_TOKEN: envField.string({ context: 'server', access: 'secret', optional: true }),
      TURNSTILE_SECRET_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
