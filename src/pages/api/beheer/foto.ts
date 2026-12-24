import { z } from 'astro/zod';
import { bewaarTijdelijkeFoto } from '../../../lib/beheer/opslag';
import { alleenIngelogd, beheerAan } from '../../../lib/beheer/toegang';
import { defineJsonEndpoint } from '../../../lib/security/endpoint';
import { json } from '../../../lib/security/http';

export const prerender = false;

/** Eén foto per verzoek, al verkleind in de browser. De server maakt er zelf een nieuwe jpg van. */
export const { POST, ALL } = defineJsonEndpoint({
  name: 'beheer-foto',
  schema: z.object({ data: z.base64() }),
  rateLimit: { limit: 120, windowMs: 10 * 60_000 },
  maxBytes: 12 * 1024 * 1024,
  enabled: beheerAan,
  guard: alleenIngelogd,
  handler: async ({ data }) => json(200, { id: await bewaarTijdelijkeFoto(Buffer.from(data, 'base64')) }),
});
