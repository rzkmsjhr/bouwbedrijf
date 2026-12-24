/**
 * Opslag op Cloudflare Workers, dat geen schijf heeft:
 *
 *   src/content zoals bij de build    zit in de Worker (virtual:site-inhoud), de foto's bij de statische bestanden
 *   wat /beheer daarna verandert      staat in KV (binding INHOUD) en gaat voor
 *
 * Alle wijzigingen samen staan onder één sleutel, dus een lezer ziet nooit een half project. KV kan op
 * een andere plek in de wereld tot een minuut achterlopen.
 */
import { env } from 'cloudflare:workers';
import { fotos, metKv, shas, teksten } from 'virtual:site-inhoud';
import { blobSha, isBeheerd } from '../beheer/inhoud';
import { schoneJpg } from './jpeg';
import type { Maat, Schijf } from './soort';

interface Kv {
  get(sleutel: string, soort: 'json'): Promise<unknown>;
  get(sleutel: string, soort: 'arrayBuffer'): Promise<ArrayBuffer | null>;
  put(sleutel: string, data: string | ArrayBufferView, opties?: { expirationTtl?: number }): Promise<void>;
  delete(sleutel: string): Promise<void>;
}
interface Beeld {
  transform(opties: { width: number; fit: 'scale-down' }): Beeld;
  output(opties: { format: string; quality: number }): Promise<{ response(): Response }>;
}
const { INHOUD, IMAGES, ASSETS } = env as unknown as {
  INHOUD: Kv;
  IMAGES: { input(data: ReadableStream): Beeld; info(data: ReadableStream): Promise<{ width?: number; height?: number }> };
  ASSETS: { fetch(url: string): Promise<Response> };
};

/** null: verwijderd. */
type Bestand = null | { sha: string; tekst: string } | ({ sha: string } & Maat);
interface Stand {
  versie: number;
  bestanden: Record<string, Bestand>;
}

const SLEUTEL = 'inhoud';
const FOTOS = 'src/content/fotos/';
const EEN_DAG = 24 * 60 * 60;
const LEEG: Stand = { versie: 0, bestanden: {} };

let bekend: { stand: Stand; gelezen: number } | undefined;

async function haalStand(): Promise<Stand> {
  if (!metKv) return LEEG;
  const uitKv = ((await INHOUD.get(SLEUTEL, 'json')) as Stand | null) ?? LEEG;
  // Vlak na het opslaan kan KV nog even de vorige stand geven.
  const eigen = bekend?.stand;
  const stand = eigen && eigen.versie > uitKv.versie && Date.now() - eigen.versie < 70_000 ? eigen : uitKv;
  bekend = { stand, gelezen: Date.now() };
  return stand;
}
const huidigeStand = async () => (bekend && Date.now() - bekend.gelezen < 3000 ? bekend.stand : haalStand());

const stroom = (data: ArrayBuffer | Uint8Array<ArrayBuffer>) => new Response(data).body!;
const kleinSleutel = (sha: string, breedte: number, ext: string) => `klein/${sha}/${breedte}.${ext}`;

async function meet(pad: string, data: Buffer): Promise<Maat> {
  if (/\.jpe?g$/i.test(pad)) {
    const { breedte, hoogte } = schoneJpg(data);
    return { breedte, hoogte };
  }
  const { width, height } = await IMAGES.info(stroom(new Uint8Array(data)));
  return { breedte: width ?? 4, hoogte: height ?? 3 };
}

/** JSON-bestanden onder src/content, voor de reader van Keystatic (keystatic-fs.ts). */
export async function alleTeksten(): Promise<Map<string, string>> {
  const uit = new Map(Object.entries(teksten));
  for (const [pad, b] of Object.entries((await huidigeStand()).bestanden)) {
    if (b && 'tekst' in b) uit.set(pad, b.tekst);
    else if (!b) uit.delete(pad);
  }
  return uit;
}

export const schijf: Schijf = {
  async klaar() {
    await haalStand();
  },

  async inhoud() {
    const uit = new Map(Object.entries(shas));
    for (const [pad, b] of Object.entries((await huidigeStand()).bestanden)) {
      if (b) uit.set(pad, b.sha);
      else uit.delete(pad);
    }
    return new Map([...uit].sort(([a], [b]) => (a < b ? -1 : 1)));
  },

  async leesTekst(pad) {
    return (await alleTeksten()).get(pad) ?? null;
  },

  async schrijf(wijzigingen) {
    const oud = await haalStand();
    const bestanden = { ...oud.bestanden };
    for (const [pad, data] of wijzigingen) {
      if (!isBeheerd(pad)) throw new Error(`Geen beheerd bestand: ${pad}`);
      const sha = data && blobSha(pad, data);
      if (sha === (shas[pad] ?? null)) delete bestanden[pad]; // weer gelijk aan de build
      else if (!data || !sha) bestanden[pad] = null;
      else if (pad.endsWith('.json')) bestanden[pad] = { sha, tekst: data.toString('utf8') };
      else {
        await INHOUD.put(`foto/${sha}`, data);
        bestanden[pad] = { sha, ...(await meet(pad, data)) };
      }
    }
    const stand: Stand = { versie: Math.max(Date.now(), oud.versie + 1), bestanden };
    await INHOUD.put(SLEUTEL, JSON.stringify(stand));
    bekend = { stand, gelezen: Date.now() };

    // Foto's opruimen die nergens meer bij horen. De verkleinde versies verlopen vanzelf.
    const inGebruik = new Set(Object.values(bestanden).map((b) => b?.sha));
    for (const b of Object.values(oud.bestanden)) {
      if (b && !('tekst' in b) && !inGebruik.has(b.sha)) await INHOUD.delete(`foto/${b.sha}`);
    }
  },

  async alleFotos() {
    const uit = new Set(Object.keys(fotos));
    for (const [pad, b] of Object.entries((await huidigeStand()).bestanden)) {
      if (!pad.startsWith(FOTOS)) continue;
      if (b) uit.add(pad.slice(FOTOS.length));
      else uit.delete(pad.slice(FOTOS.length));
    }
    return [...uit];
  },

  async fotoMaat(foto) {
    const b = (await huidigeStand()).bestanden[FOTOS + foto];
    if (b === null) return null;
    if (b && 'breedte' in b) return { breedte: b.breedte, hoogte: b.hoogte };
    return fotos[foto] ?? null;
  },

  async verkleind(foto, breedte, ext) {
    const type = ext === 'jpg' ? 'image/jpeg' : 'image/webp';
    const b = (await huidigeStand()).bestanden[FOTOS + foto];
    if (!b) {
      // Al bij de build verkleind.
      const url = `https://assets.local/fotos/${breedte}/${encodeURI(foto.replace(/\.[a-z]+$/i, ''))}.${ext}`;
      const antwoord = await ASSETS.fetch(url);
      if (!antwoord.ok) throw new Error(`Verkleinde foto ontbreekt: ${url}`);
      return { data: new Uint8Array(await antwoord.arrayBuffer()), type };
    }
    const sleutel = kleinSleutel(b.sha, breedte, ext);
    const klaar = await INHOUD.get(sleutel, 'arrayBuffer');
    if (klaar) return { data: new Uint8Array(klaar), type };

    const origineel = await INHOUD.get(`foto/${b.sha}`, 'arrayBuffer');
    if (!origineel) throw new Error(`Foto ontbreekt in KV: ${foto}`);
    try {
      const beeld = await IMAGES.input(stroom(origineel))
        .transform({ width: breedte, fit: 'scale-down' })
        .output({ format: type, quality: ext === 'jpg' ? 80 : 76 });
      const data = new Uint8Array(await beeld.response().arrayBuffer());
      await INHOUD.put(sleutel, data, { expirationTtl: 30 * EEN_DAG });
      return { data, type };
    } catch (err) {
      // Bijvoorbeeld als het gratis tegoed van Cloudflare Images op is. De browser verkleinde de foto al tot 2000px.
      console.error('[fotos] Verkleinen is niet gelukt, het origineel wordt getoond:', err);
      return { data: new Uint8Array(origineel), type: /\.png$/i.test(foto) ? 'image/png' : /\.jpe?g$/i.test(foto) ? 'image/jpeg' : 'image/webp' };
    }
  },

  maakJpg: async (data) => schoneJpg(data).jpg,

  tijdelijk: {
    bewaar: (id, jpg) => INHOUD.put(`tijdelijk/${id}`, jpg, { expirationTtl: EEN_DAG }),
    async lees(id) {
      const data = await INHOUD.get(`tijdelijk/${id}`, 'arrayBuffer');
      return data && Buffer.from(data);
    },
    wis: (id) => INHOUD.delete(`tijdelijk/${id}`),
  },

  // Verzoeken in een Worker mogen niet op elkaar wachten. Er is één eigenaar, en elke wijziging leest eerst de laatste stand.
  inRij: (werk) => werk(),
};
