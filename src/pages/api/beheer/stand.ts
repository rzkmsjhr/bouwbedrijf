import { z } from 'astro/zod';
import { haalLaatsteStand, staatLive } from '../../../lib/beheer/opslag';
import { alleenIngelogd, beheerAan } from '../../../lib/beheer/toegang';
import { defineJsonEndpoint } from '../../../lib/security/endpoint';
import { json } from '../../../lib/security/http';

export const prerender = false;

/** Staat de laatste wijziging al op de site? BeheerStand vraagt dit om de twintig seconden. */
export const { POST, ALL } = defineJsonEndpoint({
  name: 'beheer-stand',
  schema: z.object({}),
  rateLimit: { limit: 60, windowMs: 10 * 60_000 },
  enabled: beheerAan,
  guard: alleenIngelogd,
  handler: async () => json(200, { live: (await haalLaatsteStand()) && (await staatLive()) }),
});
