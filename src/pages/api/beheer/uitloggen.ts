import { z } from 'astro/zod';
import { beheerModus, logUit } from '../../../lib/beheer/toegang';
import { defineJsonEndpoint } from '../../../lib/security/endpoint';
import { json } from '../../../lib/security/http';

export const prerender = false;

export const { POST, ALL } = defineJsonEndpoint({
  name: 'beheer-uitloggen',
  schema: z.object({}),
  rateLimit: { limit: 30, windowMs: 60_000 },
  enabled: () => beheerModus() === 'wachtwoord',
  handler: (_, ctx) => {
    logUit(ctx);
    return json(200, { ok: true });
  },
});
