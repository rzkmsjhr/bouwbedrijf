/**
 * defineJsonEndpoint() is the one way to write a POST JSON API route in this starter.
 * It applies, in order:
 *
 *   1. enabled() check. Disabled endpoints return 404, so they look like they don't exist.
 *   2. Same-origin check (CSRF).
 *   3. Per-IP rate limit.
 *   4. guard(), if given. Access checks that must happen before a body is accepted.
 *   5. Size-capped JSON body parsing (415 / 413 / 400).
 *   6. Schema validation with zod (strict: unknown fields are rejected).
 *   7. Optional Cloudflare Turnstile verification (`turnstileToken` in the body).
 *   8. The handler. Any thrown error becomes a generic 500. Details are logged, never returned.
 *
 * Every other HTTP method gets a 405 with an Allow header.
 */
import type { APIContext, APIRoute } from 'astro';
import { z } from 'astro/zod';
import { HttpError, assertSameOrigin, clientIp, json, readJsonBody } from './http';
import { rateLimit, type RateLimitRule } from './rate-limit';
import { verifyTurnstile } from './turnstile';

interface EndpointOptions<S extends z.ZodObject> {
  /** Used in logs and as the rate-limit bucket name. */
  name: string;
  schema: S;
  rateLimit: RateLimitRule;
  /** Max request body size in bytes. Default 16 KB. */
  maxBytes?: number;
  /** Require a valid Turnstile token (skipped when TURNSTILE_SECRET_KEY is unset). */
  turnstile?: boolean;
  /** Return false to make the endpoint 404 (e.g. feature flags). */
  enabled?: () => boolean;
  /** Runs before the body is read. Throw an HttpError to refuse, e.g. when the caller isn't signed in. */
  guard?: (ctx: APIContext) => void;
  handler: (input: z.infer<S>, ctx: APIContext & { ip: string }) => Promise<Response> | Response;
}

export function defineJsonEndpoint<S extends z.ZodObject>(options: EndpointOptions<S>): {
  POST: APIRoute;
  ALL: APIRoute;
} {
  const { name, schema, maxBytes = 16 * 1024, turnstile = false, enabled = () => true } = options;
  // Turnstile tokens travel in the body, so allow that one extra field.
  const bodySchema = (turnstile ? schema.extend({ turnstileToken: z.string().max(2048).optional() }) : schema).strict();

  const POST: APIRoute = async (ctx) => {
    if (!enabled()) return json(404, { error: 'Not found.' });

    const ip = clientIp(ctx.request, safeClientAddress(ctx));
    try {
      assertSameOrigin(ctx.request, ctx.url, ctx.site);

      const limit = rateLimit(`${name}:${ip}`, options.rateLimit);
      if (!limit.ok) {
        throw new HttpError(429, 'Too many requests. Please slow down.', { 'Retry-After': String(limit.retryAfter) });
      }

      options.guard?.(ctx);

      const raw = await readJsonBody(ctx.request, maxBytes);
      const parsed = bodySchema.safeParse(raw);
      if (!parsed.success) {
        throw new HttpError(400, 'Invalid request: ' + parsed.error.issues.map((i) => `${i.path.join('.') || 'body'} ${i.message}`).join('; '));
      }

      const { turnstileToken, ...input } = parsed.data as z.infer<S> & { turnstileToken?: string };
      if (turnstile && !(await verifyTurnstile(turnstileToken, ip))) {
        throw new HttpError(403, 'Human verification failed. Please try again.');
      }

      return await options.handler(input as z.infer<S>, Object.assign(ctx, { ip }));
    } catch (err) {
      if (err instanceof HttpError) return json(err.status, { error: err.publicMessage }, err.headers);
      console.error(`[api:${name}]`, err);
      return json(500, { error: 'Something went wrong. Please try again.' });
    }
  };

  const ALL: APIRoute = () => json(405, { error: 'Method not allowed.' }, { Allow: 'POST' });

  return { POST, ALL };
}

function safeClientAddress(ctx: APIContext): string | undefined {
  try {
    return ctx.clientAddress;
  } catch {
    return undefined; // not available on prerendered routes or some adapters
  }
}

/** Page slugs: lowercase letters, digits, and dashes only. Prevents path traversal into the filesystem. */
export const slugSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be a lowercase slug')
  .max(100);
