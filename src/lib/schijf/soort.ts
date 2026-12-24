/** Wat de site van zijn opslag nodig heeft. node.ts en cloudflare.ts vullen dit elk op hun eigen manier in. */
import type { Wijzigingen } from '../beheer/inhoud';

export interface Maat {
  breedte: number;
  hoogte: number;
}

export interface Schijf {
  /** Aan het begin van elk verzoek, zodat één pagina steeds dezelfde stand leest. */
  klaar(): Promise<void>;
  /** Alle beheerde bestanden (isBeheerd), gesorteerd: pad en blob-SHA. */
  inhoud(): Promise<Map<string, string>>;
  /** Tekst van een JSON-bestand onder src/content. */
  leesTekst(pad: string): Promise<string | null>;
  /** Voert wijzigingen door, in volgorde. Een lezer ziet nooit een half bestand. */
  schrijf(wijzigingen: Wijzigingen): Promise<void>;

  /** Alle foto's, als pad binnen src/content/fotos. Dit is de allowlist van de fotoroutes. */
  alleFotos(): Promise<string[]>;
  /** Afmetingen zoals de foto getoond wordt. null als de foto ontbreekt of kapot is. */
  fotoMaat(foto: string): Promise<Maat | null>;
  verkleind(foto: string, breedte: number, ext: 'webp' | 'jpg'): Promise<{ data: Uint8Array<ArrayBuffer>; type: string }>;

  /** Maakt van een upload een schone jpg, zonder locatie of andere metadata. Gooit als het geen foto is. */
  maakJpg(data: Buffer): Promise<Buffer>;
  /** Uploads wachten hier tot het project wordt opgeslagen, hooguit een dag. */
  tijdelijk: {
    bewaar(id: string, jpg: Buffer): Promise<void>;
    lees(id: string): Promise<Buffer | null>;
    wis(id: string): Promise<void>;
  };

  /** Eén tegelijk: opslaan en ophalen mogen elkaar niet kruisen. */
  inRij<T>(werk: () => Promise<T>): Promise<T>;
}
