/**
 * De bestanden die de eigenaar via /beheer bijhoudt, met een vingerafdruk van hun inhoud.
 *
 * De vingerafdruk van elk bestand is de blob-SHA van Git, zodat de schijf direct te vergelijken is
 * met GitHub. Die van alles samen gaat bij de build mee (astro.config.mjs): wijkt de schijf daarvan
 * af, dan staat de laatste wijziging nog niet op de statische site.
 *
 * Geen imports uit Astro: astro.config.mjs laadt dit bestand ook.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export const PROJECT_MAP = 'src/content/projecten';
export const PROJECT_FOTOS = 'src/content/fotos/projecten';
export const REVIEWS = 'src/content/settings/reviews.json';

const PROJECT = /^src\/content\/projecten\/[^/\\.][^/\\]*\.json$/;
const FOTO = /^src\/content\/fotos\/projecten\/[^/\\.][^/\\]*\/[^/\\.][^/\\]*\.(jpe?g|png|webp|avif)$/i;

/** Alleen deze paden worden ooit opgehaald, overschreven of verwijderd. */
export const isBeheerd = (pad: string) => pad === REVIEWS || PROJECT.test(pad) || FOTO.test(pad);

export const opSchijf = (pad: string) => path.join(process.cwd(), pad);

export function blobSha(pad: string, data: Buffer): string {
  // Een Windows-checkout kan CRLF hebben waar Git LF bewaart.
  const inhoud = pad.endsWith('.json') ? Buffer.from(data.toString('utf8').replaceAll('\r\n', '\n')) : data;
  return createHash('sha1').update(`blob ${inhoud.length}\0`).update(inhoud).digest('hex');
}

const bekend = new Map<string, { mtime: number; grootte: number; sha: string }>();

/** Alle beheerde bestanden op schijf: pad en blob-SHA. */
export async function lokaleInhoud(): Promise<Map<string, string>> {
  const paden = [REVIEWS];
  for (const map of [PROJECT_MAP, PROJECT_FOTOS]) {
    const namen = await fs.readdir(opSchijf(map), { recursive: true }).catch(() => [] as string[]);
    paden.push(...namen.map((n) => `${map}/${n.split(path.sep).join('/')}`));
  }
  const uit = new Map<string, string>();
  for (const pad of paden.filter(isBeheerd).sort()) {
    const stat = await fs.stat(opSchijf(pad)).catch(() => null);
    if (!stat?.isFile()) continue;
    let b = bekend.get(pad);
    if (b?.mtime !== stat.mtimeMs || b.grootte !== stat.size) {
      b = { mtime: stat.mtimeMs, grootte: stat.size, sha: blobSha(pad, await fs.readFile(opSchijf(pad))) };
      bekend.set(pad, b);
    }
    uit.set(pad, b.sha);
  }
  return uit;
}

/** Eén vingerafdruk voor alle beheerde bestanden samen. */
export async function inhoudStand(): Promise<string> {
  const som = createHash('sha256');
  for (const [pad, sha] of await lokaleInhoud()) som.update(`${sha} ${pad}\n`);
  return som.digest('hex');
}

/** null verwijdert het bestand. */
export type Wijzigingen = Map<string, Buffer | null>;

/** Voert wijzigingen door op schijf, in volgorde. Een lezer ziet nooit een half bestand. */
export async function schrijfInhoud(wijzigingen: Wijzigingen): Promise<void> {
  for (const [pad, data] of wijzigingen) {
    if (!isBeheerd(pad)) throw new Error(`Geen beheerd bestand: ${pad}`);
    const doel = opSchijf(pad);
    if (data === null) {
      await fs.rm(doel, { force: true });
      // Een lege fotomap opruimen. Mislukt zolang er nog foto's in staan, en dat is de bedoeling.
      if (pad.startsWith(PROJECT_FOTOS)) await fs.rmdir(path.dirname(doel)).catch(() => {});
      continue;
    }
    await fs.mkdir(path.dirname(doel), { recursive: true });
    const tijdelijk = `${doel}.${process.pid}.tmp`;
    await fs.writeFile(tijdelijk, data);
    await fs.rename(tijdelijk, doel);
  }
}
