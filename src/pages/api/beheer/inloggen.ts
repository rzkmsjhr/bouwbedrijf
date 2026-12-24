import { z } from 'astro/zod';
import { beheerModus, logIn, wachtwoordKlopt } from '../../../lib/beheer/toegang';
import { defineJsonEndpoint } from '../../../lib/security/endpoint';
import { HttpError, json } from '../../../lib/security/http';

export const prerender = false;

export const { POST, ALL } = defineJsonEndpoint({
  name: 'beheer-inloggen',
  schema: z.object({ wachtwoord: z.string().min(1).max(200) }),
  rateLimit: { limit: 8, windowMs: 15 * 60_000 },
  enabled: () => beheerModus() === 'wachtwoord',
  handler: ({ wachtwoord }, ctx) => {
    if (!wachtwoordKlopt(wachtwoord)) throw new HttpError(422, 'Dit wachtwoord klopt niet.');
    logIn(ctx);
    return json(200, { ok: true });
  },
});
