import { z } from 'astro/zod';
import { verwijderProject } from '../../../lib/beheer/opslag';
import { alleenIngelogd, beheerAan } from '../../../lib/beheer/toegang';
import { defineJsonEndpoint, slugSchema } from '../../../lib/security/endpoint';
import { json } from '../../../lib/security/http';

export const prerender = false;

export const { POST, ALL } = defineJsonEndpoint({
  name: 'beheer-project-verwijderen',
  schema: z.object({ slug: slugSchema }),
  rateLimit: { limit: 30, windowMs: 10 * 60_000 },
  enabled: beheerAan,
  guard: alleenIngelogd,
  handler: async ({ slug }) => {
    await verwijderProject(slug);
    return json(200, { ok: true });
  },
});
