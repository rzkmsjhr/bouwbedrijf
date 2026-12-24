import { z } from 'astro/zod';
import { bewaarProject } from '../../../lib/beheer/opslag';
import { alleenIngelogd, beheerAan } from '../../../lib/beheer/toegang';
import { MOMENTEN, SOORTEN } from '../../../lib/cms/projecten-schema';
import { defineJsonEndpoint, slugSchema } from '../../../lib/security/endpoint';
import { json } from '../../../lib/security/http';

export const prerender = false;

const waarden = <T extends string>(lijst: readonly { value: T }[]) => lijst.map((x) => x.value) as [T, ...T[]];

const foto = z
  .object({ id: z.uuid().optional(), pad: z.string().max(300).optional(), moment: z.enum(waarden(MOMENTEN)) })
  .strict()
  .refine((f) => !!f.id !== !!f.pad, 'needs either id or pad');

export const { POST, ALL } = defineJsonEndpoint({
  name: 'beheer-project-opslaan',
  schema: z.object({
    slug: slugSchema.optional(),
    titel: z.string().trim().min(1).max(80),
    soort: z.enum(waarden(SOORTEN)),
    plaats: z.string().trim().max(60),
    datum: z.iso.date(),
    omschrijving: z.string().trim().max(1000),
    fotos: z.array(foto).min(1).max(30),
  }),
  rateLimit: { limit: 60, windowMs: 10 * 60_000 },
  enabled: beheerAan,
  guard: alleenIngelogd,
  handler: async (invoer) => json(200, { slug: await bewaarProject(invoer) }),
});
