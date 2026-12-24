import { z } from 'astro/zod';
import { bewaarReviews } from '../../../lib/beheer/opslag';
import { alleenIngelogd, beheerAan } from '../../../lib/beheer/toegang';
import { defineJsonEndpoint } from '../../../lib/security/endpoint';
import { json } from '../../../lib/security/http';

export const prerender = false;

export const { POST, ALL } = defineJsonEndpoint({
  name: 'beheer-reviews-opslaan',
  schema: z.object({
    cijfer: z.string().trim().regex(/^[1-5](,\d)?$/),
    aantal: z.number().int().min(0).max(100_000),
    items: z.array(z.object({ naam: z.string().trim().min(1).max(80), tekst: z.string().trim().min(1).max(4000) }).strict()).max(40),
  }),
  rateLimit: { limit: 60, windowMs: 10 * 60_000 },
  maxBytes: 256 * 1024,
  enabled: beheerAan,
  guard: alleenIngelogd,
  handler: async (invoer) => {
    await bewaarReviews(invoer);
    return json(200, { ok: true });
  },
});
