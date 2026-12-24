/**
 * Foto's uit de content (src/content/fotos). Originelen van een telefoon zijn te groot voor een
 * webpagina, dus /fotos/<breedte>/<pad>.webp levert verkleinde versies (src/pages/fotos/[...pad].ts).
 * Op productie worden die bij de build gemaakt, op staging per verzoek.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

export const FOTO_MAP = path.join(process.cwd(), 'src/content/fotos');
export const BREEDTES = [320, 640, 960, 1440] as const;
export const DEEL_BREEDTE = 1200; // jpg voor Open Graph (WhatsApp, Facebook)

const PREFIX = '/fotos/';

export interface Foto {
  /** Pad zoals het in de content staat: /fotos/projecten/<slug>/<bestand>.jpg */
  pad: string;
  breedte: number;
  hoogte: number;
}

/** Alle fotobestanden, als pad binnen FOTO_MAP met schuine strepen. Dit is de allowlist van de route. */
export function alleFotos(): string[] {
  if (!fs.existsSync(FOTO_MAP)) return [];
  return fs
    .readdirSync(FOTO_MAP, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && /\.(jpe?g|png|webp|avif)$/i.test(f.name))
    .map((f) => path.relative(FOTO_MAP, path.join(f.parentPath, f.name)).split(path.sep).join('/'));
}

const zonderExtensie = (p: string) => p.replace(/\.[a-z]+$/i, '');

/** Zoekt het bestand bij een pad zonder extensie. Alleen bestanden uit de allowlist komen terug. */
export function vindFoto(pad: string): string | undefined {
  const gevonden = alleFotos().find((f) => zonderExtensie(f) === pad);
  return gevonden && path.join(FOTO_MAP, gevonden);
}

const maten = new Map<string, { mtime: number; breedte: number; hoogte: number }>();

/** Leest de afmetingen, rekening houdend met de draaistand die telefoons in EXIF zetten. */
export async function leesFoto(pad: string | null | undefined): Promise<Foto | null> {
  if (!pad?.startsWith(PREFIX)) return null;
  const bestand = path.join(FOTO_MAP, pad.slice(PREFIX.length));
  if (!bestand.startsWith(FOTO_MAP + path.sep)) return null;
  try {
    const mtime = fs.statSync(bestand).mtimeMs;
    const bekend = maten.get(bestand);
    if (bekend?.mtime === mtime) return { pad, breedte: bekend.breedte, hoogte: bekend.hoogte };
    const m = await sharp(bestand).metadata();
    const gedraaid = (m.orientation ?? 1) >= 5;
    const breedte = (gedraaid ? m.height : m.width) ?? 4;
    const hoogte = (gedraaid ? m.width : m.height) ?? 3;
    maten.set(bestand, { mtime, breedte, hoogte });
    return { pad, breedte, hoogte };
  } catch {
    return null; // ontbrekend of kapot bestand: de rest van de pagina blijft werken
  }
}

const nietGevonden = () => new Response('Niet gevonden', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

/** Antwoord op /fotos/<breedte>/<pad>.<webp|jpg>. Ook gebruikt door /beheer/fotos/. */
export async function fotoAntwoord(verzoek = '', cache = 'public, max-age=86400, stale-while-revalidate=604800'): Promise<Response> {
  const match = /^(\d+)\/(.+)\.(webp|jpg)$/.exec(verzoek);
  if (!match) return nietGevonden();
  const breedte = Number(match[1]);
  const ext = match[3];
  const toegestaan = ext === 'jpg' ? breedte === DEEL_BREEDTE : (BREEDTES as readonly number[]).includes(breedte);
  const bestand = toegestaan && vindFoto(match[2]!);
  if (!bestand) return nietGevonden();

  const beeld = sharp(bestand).rotate().resize({ width: breedte, withoutEnlargement: true });
  const data = await (ext === 'jpg' ? beeld.jpeg({ quality: 80, mozjpeg: true }) : beeld.webp({ quality: 76 })).toBuffer();
  return new Response(new Uint8Array(data), {
    headers: { 'Content-Type': ext === 'jpg' ? 'image/jpeg' : 'image/webp', 'Cache-Control': cache },
  });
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
