/**
 * Dezelfde verkleinde foto's als /fotos/, maar altijd per verzoek en alleen na inloggen. Zo ziet de
 * eigenaar een nieuwe foto in /beheer al voordat de site opnieuw is gebouwd.
 */
import type { APIRoute } from 'astro';
import { isIngelogd } from '../../../lib/beheer/toegang';
import { fotoAntwoord } from '../../../lib/fotos';

export const prerender = false;

export const GET: APIRoute = ({ params, cookies }) =>
  isIngelogd(cookies) ? fotoAntwoord(params.pad, 'private, max-age=86400') : new Response(null, { status: 404 });
