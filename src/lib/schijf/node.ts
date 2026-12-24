/** Opslag op een gewone server, op de dev-server en tijdens de build: src/content op schijf, foto's via sharp. */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { blobSha, isBeheerd, PROJECT_FOTOS, PROJECT_MAP, REVIEWS } from '../beheer/inhoud';
import type { Schijf } from './soort';

const FOTO_MAP = path.join(process.cwd(), 'src/content/fotos');
const TIJDELIJK = path.join(os.tmpdir(), 'verberg-beheer');
const EEN_DAG = 24 * 60 * 60 * 1000;

const opSchijf = (pad: string) => path.join(process.cwd(), pad);
const tijdelijkPad = (id: string) => path.join(TIJDELIJK, `${id}.jpg`);

const shas = new Map<string, { mtime: number; grootte: number; sha: string }>();
const maten = new Map<string, { mtime: number; breedte: number; hoogte: number }>();
let rij: Promise<unknown> = Promise.resolve();

export const schijf: Schijf = {
  async klaar() {},

  async inhoud() {
    const paden = [REVIEWS];
    for (const map of [PROJECT_MAP, PROJECT_FOTOS]) {
      const namen = await fs.readdir(opSchijf(map), { recursive: true }).catch(() => [] as string[]);
      paden.push(...namen.map((n) => `${map}/${n.split(path.sep).join('/')}`));
    }
    const uit = new Map<string, string>();
    for (const pad of paden.filter(isBeheerd).sort()) {
      const stat = await fs.stat(opSchijf(pad)).catch(() => null);
      if (!stat?.isFile()) continue;
      let b = shas.get(pad);
      if (b?.mtime !== stat.mtimeMs || b.grootte !== stat.size) {
        b = { mtime: stat.mtimeMs, grootte: stat.size, sha: blobSha(pad, await fs.readFile(opSchijf(pad))) };
        shas.set(pad, b);
      }
      uit.set(pad, b.sha);
    }
    return uit;
  },

  leesTekst: (pad) => fs.readFile(opSchijf(pad), 'utf8').catch(() => null),

  async schrijf(wijzigingen) {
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
      const half = `${doel}.${process.pid}.tmp`;
      await fs.writeFile(half, data);
      await fs.rename(half, doel);
    }
  },

  async alleFotos() {
    const alles = await fs.readdir(FOTO_MAP, { recursive: true, withFileTypes: true }).catch(() => []);
    return alles
      .filter((f) => f.isFile() && /\.(jpe?g|png|webp|avif)$/i.test(f.name))
      .map((f) => path.relative(FOTO_MAP, path.join(f.parentPath, f.name)).split(path.sep).join('/'));
  },

  async fotoMaat(foto) {
    const bestand = path.join(FOTO_MAP, foto);
    if (!bestand.startsWith(FOTO_MAP + path.sep)) return null;
    try {
      const mtime = (await fs.stat(bestand)).mtimeMs;
      let m = maten.get(bestand);
      if (m?.mtime !== mtime) {
        const meta = await sharp(bestand).metadata();
        // Telefoons zetten de draaistand in EXIF in plaats van de foto te draaien.
        const gedraaid = (meta.orientation ?? 1) >= 5;
        m = { mtime, breedte: (gedraaid ? meta.height : meta.width) ?? 4, hoogte: (gedraaid ? meta.width : meta.height) ?? 3 };
        maten.set(bestand, m);
      }
      return { breedte: m.breedte, hoogte: m.hoogte };
    } catch {
      return null;
    }
  },

  async verkleind(foto, breedte, ext) {
    const beeld = sharp(path.join(FOTO_MAP, foto)).rotate().resize({ width: breedte, withoutEnlargement: true });
    const data = await (ext === 'jpg' ? beeld.jpeg({ quality: 80, mozjpeg: true }) : beeld.webp({ quality: 76 })).toBuffer();
    return { data: new Uint8Array(data), type: ext === 'jpg' ? 'image/jpeg' : 'image/webp' };
  },

  maakJpg: (data) =>
    sharp(data, { limitInputPixels: 60_000_000 })
      .rotate()
      .resize(2000, 2000, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 86, mozjpeg: true })
      .toBuffer(),

  tijdelijk: {
    async bewaar(id, jpg) {
      await fs.mkdir(TIJDELIJK, { recursive: true });
      for (const naam of await fs.readdir(TIJDELIJK)) {
        const oud = path.join(TIJDELIJK, naam);
        const stat = await fs.stat(oud).catch(() => null);
        if (stat && Date.now() - stat.mtimeMs > EEN_DAG) await fs.rm(oud, { force: true });
      }
      await fs.writeFile(tijdelijkPad(id), jpg);
    },
    lees: (id) => fs.readFile(tijdelijkPad(id)).catch(() => null),
    wis: (id) => fs.rm(tijdelijkPad(id), { force: true }),
  },

  inRij<T>(werk: () => Promise<T>): Promise<T> {
    const beurt = rij.then(werk, werk);
    rij = beurt.catch(() => {});
    return beurt;
  },
};
