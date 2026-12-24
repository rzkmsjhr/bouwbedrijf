/**
 * Foto's uit de content (src/content/fotos). Originelen van een telefoon zijn te groot voor een
 * webpagina, dus /fotos/<breedte>/<pad>.webp levert verkleinde versies (src/pages/fotos/[...pad].ts).
 * Op productie worden die bij de build gemaakt, op staging per verzoek. Lezen en verkleinen doet src/lib/schijf.
 */
import { schijf, type Maat } from './schijf';

export const BREEDTES = [320, 640, 960, 1440] as const;
export const DEEL_BREEDTE = 1200; // jpg voor Open Graph (WhatsApp, Facebook)

const PREFIX = '/fotos/';

export interface Foto extends Maat {
  /** Pad zoals het in de content staat: /fotos/projecten/<slug>/<bestand>.jpg */
  pad: string;
}

const zonderExtensie = (p: string) => p.replace(/\.[a-z]+$/i, '');

export async function leesFoto(pad: string | null | undefined): Promise<Foto | null> {
  if (!pad?.startsWith(PREFIX)) return null;
  const maat = await schijf.fotoMaat(pad.slice(PREFIX.length));
  return maat && { pad, ...maat }; // ontbrekend of kapot bestand: de rest van de pagina blijft werken
}

/** Alle verkleinde versies van een foto (pad binnen src/content/fotos), zoals de route ze aanbiedt. */
export function versies(foto: string): { url: string; breedte: number; ext: 'webp' | 'jpg' }[] {
  const naam = zonderExtensie(foto);
  return [
    ...BREEDTES.map((breedte) => ({ url: `${breedte}/${naam}.webp`, breedte, ext: 'webp' as const })),
    { url: `${DEEL_BREEDTE}/${naam}.jpg`, breedte: DEEL_BREEDTE, ext: 'jpg' as const },
  ];
}

const nietGevonden = () => new Response('Niet gevonden', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

/** Antwoord op /fotos/<breedte>/<pad>.<webp|jpg>. Ook gebruikt door /beheer/fotos/. */
export async function fotoAntwoord(verzoek = '', cache = 'public, max-age=86400, stale-while-revalidate=604800'): Promise<Response> {
  const match = /^(\d+)\/(.+)\.(webp|jpg)$/.exec(verzoek);
  if (!match) return nietGevonden();
  const breedte = Number(match[1]);
  const ext = match[3];
  const toegestaan = ext === 'jpg' ? breedte === DEEL_BREEDTE : (BREEDTES as readonly number[]).includes(breedte);
  const foto = toegestaan && (await schijf.alleFotos()).find((f) => zonderExtensie(f) === match[2]);
  if (!foto) return nietGevonden();

  const { data, type } = await schijf.verkleind(foto, breedte, ext as 'webp' | 'jpg');
  return new Response(data, { headers: { 'Content-Type': type, 'Cache-Control': cache } });
}

export function fotoUrl(foto: Foto, breedte: number, ext: 'webp' | 'jpg' = 'webp'): string {
  return `${PREFIX}${breedte}/${zonderExtensie(foto.pad.slice(PREFIX.length))}.${ext}`;
}

/** Bronnen voor <img srcset>. Nooit groter dan het origineel nodig heeft. */
export function fotoSrcset(foto: Foto): string {
  return BREEDTES.filter((b, i) => i === 0 || b <= foto.breedte || BREEDTES[i - 1]! < foto.breedte)
    .map((b) => `${fotoUrl(foto, b)} ${Math.min(b, foto.breedte)}w`)
    .join(', ');
}
