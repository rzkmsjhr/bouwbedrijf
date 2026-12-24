/**
 * Bouwt de site voor Cloudflare Workers, waar geen schijf is en sharp niet draait (docs/CLOUDFLARE.md):
 *
 *   src/lib/schijf        leest uit de build en uit KV in plaats van van schijf
 *   Keystatic-reader      leest via dezelfde opslag
 *   foto's                worden hier al verkleind en gaan als statische bestanden mee
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { versies } from '../lib/fotos';
import { schijf } from '../lib/schijf/node';

const INHOUD = 'virtual:site-inhoud';
const TEGELIJK = 4;

/** Met gewone schuine strepen, zoals Vite: anders zit dezelfde module op Windows twee keer in de build. */
const bestand = (pad: string) => fileURLToPath(new URL(pad, import.meta.url)).split(path.sep).join('/');

async function siteInhoud(metKv: boolean): Promise<string> {
  const namen = (await fs.readdir('src/content', { recursive: true })).map((n) => `src/content/${n.split(path.sep).join('/')}`);
  const teksten: Record<string, string> = {};
  for (const pad of namen.filter((n) => n.endsWith('.json')).sort()) teksten[pad] = await fs.readFile(pad, 'utf8');
  const fotos: Record<string, unknown> = {};
  for (const foto of (await schijf.alleFotos()).sort()) {
    const maat = await schijf.fotoMaat(foto);
    if (maat) fotos[foto] = maat;
  }
  const alles = { teksten, fotos, shas: Object.fromEntries(await schijf.inhoud()), metKv };
  return Object.entries(alles).map(([naam, waarde]) => `export const ${naam} = ${JSON.stringify(waarde)};`).join('\n');
}

export default function cloudflareInhoud(): AstroIntegration {
  return {
    name: 'agency:cloudflare',
    hooks: {
      'astro:config:setup': ({ updateConfig }) => {
        updateConfig({
          vite: {
            plugins: [
              {
                name: 'agency:cloudflare-inhoud',
                enforce: 'pre',
                resolveId(bron, van) {
                  if (bron === INHOUD) return `\0${INHOUD}`;
                  const vanaf = van?.split(path.sep).join('/') ?? '';
                  if (bron === './node' && vanaf.endsWith('/src/lib/schijf/index.ts')) return bestand('../lib/schijf/cloudflare.ts');
                },
                // Vervangen in de code: de plugin van Cloudflare neemt node:fs eerder over dan resolveId hierboven.
                transform(code, id) {
                  if (!/@keystatic[\\/]core[\\/]dist[\\/]keystatic-core-reader\.[\w.-]*js/.test(id)) return;
                  const nieuw = code.replace(/(['"])node:fs\/promises\1/, () => JSON.stringify(bestand('../lib/schijf/keystatic-fs.ts')));
                  if (nieuw === code) throw new Error('De reader van Keystatic is veranderd: controleer src/lib/schijf/keystatic-fs.ts.');
                  return { code: nieuw, map: null };
                },
                load(id) {
                  if (id === `\0${INHOUD}`) return siteInhoud(this.environment.name !== 'prerender');
                },
              },
            ],
          },
        });
      },
      'astro:build:done': async ({ dir, logger }) => {
        const doel = path.join(fileURLToPath(dir), 'fotos');
        const werk = (await schijf.alleFotos()).flatMap((foto) => versies(foto).map((v) => ({ foto, ...v })));
        const aantal = werk.length;
        await Promise.all(
          Array.from({ length: TEGELIJK }, async () => {
            for (let v = werk.shift(); v; v = werk.shift()) {
              const naar = path.join(doel, v.url);
              await fs.mkdir(path.dirname(naar), { recursive: true });
              await fs.writeFile(naar, (await schijf.verkleind(v.foto, v.breedte, v.ext)).data);
            }
          })
        );
        logger.info(`${aantal} verkleinde foto's gemaakt.`);
      },
    },
  };
}
