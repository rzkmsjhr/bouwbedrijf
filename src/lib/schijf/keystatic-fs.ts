/**
 * Het kleine stukje node:fs/promises dat de reader van Keystatic gebruikt, bovenop schijf/cloudflare.ts.
 * Alleen in een build voor Cloudflare (src/integrations/cloudflare.ts).
 */
import { alleTeksten } from './cloudflare';

const inRepo = (p: string) => p.slice(Math.max(0, p.indexOf('src/content')));
const nietGevonden = (p: string) => Object.assign(new Error(`ENOENT: ${p}`), { code: 'ENOENT' });

async function readFile(p: string): Promise<Uint8Array> {
  const tekst = (await alleTeksten()).get(inRepo(p));
  if (tekst === undefined) throw nietGevonden(p);
  return new TextEncoder().encode(tekst);
}

async function readdir(p: string) {
  const map = `${inRepo(p).replace(/\/$/, '')}/`;
  const namen = new Map<string, boolean>();
  for (const pad of (await alleTeksten()).keys()) {
    if (!pad.startsWith(map)) continue;
    const [naam, ...rest] = pad.slice(map.length).split('/');
    namen.set(naam!, rest.length === 0);
  }
  if (!namen.size) throw nietGevonden(p);
  return [...namen].map(([name, bestand]) => ({ name, isFile: () => bestand, isDirectory: () => !bestand }));
}

async function stat(p: string) {
  const pad = inRepo(p);
  if (![...(await alleTeksten()).keys()].some((k) => k === pad || k.startsWith(`${pad}/`))) throw nietGevonden(p);
  return {};
}

export default { readFile, readdir, stat };
