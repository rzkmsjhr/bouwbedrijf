/**
 * De bestanden die de eigenaar via /beheer bijhoudt, met een vingerafdruk van hun inhoud.
 *
 * De vingerafdruk van elk bestand is de blob-SHA van Git, zodat de opslag (src/lib/schijf) direct te
 * vergelijken is met GitHub. Die van alles samen gaat bij de build mee (astro.config.mjs): wijkt de
 * opslag daarvan af, dan staat de laatste wijziging nog niet op de statische site.
 *
 * Geen imports uit Astro: astro.config.mjs laadt dit bestand ook.
 */
import { createHash } from 'node:crypto';

export const PROJECT_MAP = 'src/content/projecten';
export const PROJECT_FOTOS = 'src/content/fotos/projecten';
export const REVIEWS = 'src/content/settings/reviews.json';

const PROJECT = /^src\/content\/projecten\/[^/\\.][^/\\]*\.json$/;
const FOTO = /^src\/content\/fotos\/projecten\/[^/\\.][^/\\]*\/[^/\\.][^/\\]*\.(jpe?g|png|webp|avif)$/i;

/** Alleen deze paden worden ooit opgehaald, overschreven of verwijderd. */
export const isBeheerd = (pad: string) => pad === REVIEWS || PROJECT.test(pad) || FOTO.test(pad);

export function blobSha(pad: string, data: Buffer): string {
  // Een Windows-checkout kan CRLF hebben waar Git LF bewaart.
  const inhoud = pad.endsWith('.json') ? Buffer.from(data.toString('utf8').replaceAll('\r\n', '\n')) : data;
  return createHash('sha1').update(`blob ${inhoud.length}\0`).update(inhoud).digest('hex');
}

/** Eén vingerafdruk voor alle beheerde bestanden samen. */
export function vingerafdruk(inhoud: Map<string, string>): string {
  const som = createHash('sha256');
  for (const [pad, sha] of inhoud) som.update(`${sha} ${pad}\n`);
  return som.digest('hex');
}

/** null verwijdert het bestand. */
export type Wijzigingen = Map<string, Buffer | null>;
