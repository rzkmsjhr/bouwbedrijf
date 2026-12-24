/**
 * Runs on every response rendered on request: API routes, Keystatic, and content pages
 * on staging. Prerendered pages don't pass through here. They get the same headers
 * from _headers.json (see src/integrations/static-headers.ts).
 */
import { defineMiddleware, sequence } from 'astro:middleware';
import { beheerAan, isIngelogd } from './lib/beheer/toegang';
import { CMS_GATE_COOKIE, cmsMode, isCmsRoute, isValidGateCookie } from './lib/security/cms';
import { inlineScriptHashes, securityHeaders, thirdPartyFromEnv, type ResponseKind } from './lib/security/headers';
import { schijf } from './lib/schijf';
import { getSiteEnv } from './lib/site';

const notFound = () =>
  new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });

/** De opslag leest hier de laatste stand, zodat een pagina die niet halverwege ziet veranderen (src/lib/schijf). */
const inhoud = defineMiddleware(async (ctx, next) => {
  if (!ctx.isPrerendered) await schijf.klaar();
  return next();
});

/**
 * T11: block Keystatic unless it is open, or the visitor came through CMS_PATH (gate cookie).
 * The CMS_PATH entry route itself is src/integrations/cms-gate-endpoint.ts.
 */
const cmsGate = defineMiddleware(async (ctx, next) => {
  if (isCmsRoute(ctx.url.pathname)) {
    const mode = cmsMode();
    if (mode === 'disabled') return notFound();
    if (mode === 'gated' && !isValidGateCookie(ctx.cookies.get(CMS_GATE_COOKIE)?.value)) return notFound();
    // Staging with local storage has no login of its own, so it uses the /beheer login (docs/BEHEER.md).
    if (mode === 'open' && !isIngelogd(ctx.cookies) && beheerAan()) return notFound();
  }
  return next();
});

/** T13: security headers and CSP for responses rendered on request. */
const headers = defineMiddleware(async (ctx, next) => {
  const response = await next();
  // At build time, prerendered pages get their headers from _headers.json instead.
  // The dev server renders every page on request, so they get headers here too.
  if (ctx.isPrerendered && !import.meta.env.DEV) return response;

  const { pathname } = ctx.url;
  const kind: ResponseKind = isCmsRoute(pathname) ? 'cms' : pathname.startsWith('/api/') ? 'api' : 'page';
  const isHtml = (response.headers.get('content-type') ?? '').includes('text/html');
  const dev = import.meta.env.DEV;

  // Hash inline scripts of HTML pages so the CSP can allow exactly those scripts.
  let body: BodyInit | null = response.body;
  let scriptHashes: string[] = [];
  if (kind === 'page' && isHtml && !dev) {
    const html = await response.text();
    scriptHashes = inlineScriptHashes(html);
    body = html;
  }

  const result = new Response(body, response);
  const values = securityHeaders({
    kind,
    scriptHashes,
    dev,
    production: getSiteEnv() === 'production',
    https: ctx.url.protocol === 'https:' || (ctx.site?.protocol === 'https:'),
    thirdParty: thirdPartyFromEnv(process.env),
  });
  for (const [name, value] of Object.entries(values)) result.headers.set(name, value);
  return result;
});

export const onRequest = sequence(inhoud, cmsGate, headers);
