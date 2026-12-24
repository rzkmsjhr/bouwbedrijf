/**
 * Projecten en reviews wegschrijven als dezelfde JSON-bestanden die Keystatic leest: op GitHub als
 * dat is ingesteld (github.ts), anders alleen in de opslag van deze omgeving (src/lib/schijf).
 *
 * Foto's wachten eerst in een tijdelijke opslag (bewaarTijdelijkeFoto). Pas bij het opslaan van het project
 * verhuizen ze naar src/content/fotos, zodat een afgebroken formulier geen losse foto's achterlaat.
 */
import { randomUUID } from 'node:crypto';
import { HttpError } from '../security/http';
import { schijf } from '../schijf';
import type { Moment, Soort } from '../cms/projecten-schema';
import { githubAan, legVast, ververs } from './github';
import { PROJECT_FOTOS, PROJECT_MAP, REVIEWS, vingerafdruk, type Wijzigingen } from './inhoud';

/** Vingerafdruk van de inhoud bij de build (astro.config.mjs). Leeg waar elke wijziging meteen zichtbaar is. */
declare const __BEHEER_STAND__: string;

/** Deze adressen onder /beheer/ zijn al bezet door een eigen pagina. */
const BEZET = new Set(['nieuw', 'reviews', 'fotos']);

const alsJson = (data: unknown) => Buffer.from(JSON.stringify(data, null, 2) + '\n');

/** Haalt de laatste stand op. `false` als de opslag nu niet bereikbaar is. */
export async function haalLaatsteStand(): Promise<boolean> {
  if (!githubAan()) return true;
  return schijf.inRij(ververs).then(
    () => true,
    (err) => {
      if (!(err instanceof HttpError)) console.error('[beheer]', err);
      return false;
    }
  );
}

/** Staat alles wat is opgeslagen ook op de site? */
export const staatLive = async () => __BEHEER_STAND__ === '' || __BEHEER_STAND__ === vingerafdruk(await schijf.inhoud());

/** Rekent op de laatste stand uit wat er verandert, legt dat vast en werkt dan pas de schijf bij. */
function wijzig<T>(werk: () => Promise<{ wijzigingen: Wijzigingen; bericht: string; uitkomst: T }>): Promise<T> {
  return schijf.inRij(async () => {
    const github = githubAan();
    if (github) await ververs();
    const { wijzigingen, bericht, uitkomst } = await werk();
    if (github) await legVast(wijzigingen, `Beheer: ${bericht}`.replace(/\s+/g, ' '));
    await schijf.schrijf(wijzigingen);
    return uitkomst;
  });
}

/** Draait de foto rechtop, verkleint hem en schrijft een nieuwe jpg. Locatie en andere metadata vallen weg. */
export async function bewaarTijdelijkeFoto(data: Buffer): Promise<string> {
  let jpg: Buffer;
  try {
    jpg = await schijf.maakJpg(data);
  } catch {
    throw new HttpError(422, 'Deze foto kan niet worden gelezen. Kies een JPG of PNG.');
  }
  const id = randomUUID();
  await schijf.tijdelijk.bewaar(id, jpg);
  return id;
}

export interface ProjectInvoer {
  slug?: string;
  titel: string;
  soort: Soort;
  plaats: string;
  datum: string;
  omschrijving: string;
  /** Een nieuwe foto heeft een id van bewaarTijdelijkeFoto, een bestaande foto zijn pad. */
  fotos: { id?: string; pad?: string; moment: Moment }[];
}

interface ProjectBestand extends Omit<ProjectInvoer, 'slug' | 'fotos'> {
  fotos: { bestand: string; moment: Moment }[];
}

function maakSlug(titel: string): string {
  const slug = titel
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 70)
    .replace(/^-+|-+$/g, '');
  return slug || 'project';
}

async function vrijeSlug(titel: string): Promise<string> {
  const basis = maakSlug(titel);
  const paden = [...(await schijf.inhoud()).keys()];
  for (let n = 1; ; n++) {
    const slug = n === 1 ? basis : `${basis}-${n}`;
    if (BEZET.has(slug)) continue;
    if (!paden.some((p) => p === `${PROJECT_MAP}/${slug}.json` || p.startsWith(`${PROJECT_FOTOS}/${slug}/`))) return slug;
  }
}

async function leesProject(slug: string): Promise<ProjectBestand> {
  const inhoud = await schijf.leesTekst(`${PROJECT_MAP}/${slug}.json`);
  if (inhoud === null) throw new HttpError(404, 'Dit project bestaat niet meer.');
  return JSON.parse(inhoud) as ProjectBestand;
}

/** `slug` is al gecontroleerd met slugSchema, dus veilig als bestandsnaam. */
export async function bewaarProject(invoer: ProjectInvoer): Promise<string> {
  const tijdelijk = invoer.fotos.flatMap((f) => (f.id ? [f.id] : []));

  const slug = await wijzig(async () => {
    const slug = invoer.slug ?? (await vrijeSlug(invoer.titel));
    const oud = invoer.slug ? await leesProject(slug) : null;
    const oudePaden = new Set(oud?.fotos.map((f) => f.bestand));
    const wijzigingen: Wijzigingen = new Map();
    const fotos: ProjectBestand['fotos'] = [];

    for (const { id, pad, moment } of invoer.fotos) {
      if (pad) {
        if (!oudePaden.has(pad)) throw new HttpError(422, 'Een van de foto\'s hoort niet bij dit project. Laad de pagina opnieuw.');
        fotos.push({ bestand: pad, moment });
        continue;
      }
      const data = await schijf.tijdelijk.lees(id!);
      if (!data) throw new HttpError(422, 'Een foto is niet meer beschikbaar. Haal hem weg en kies hem opnieuw.');
      wijzigingen.set(`${PROJECT_FOTOS}/${slug}/foto-${id}.jpg`, data);
      fotos.push({ bestand: `/fotos/projecten/${slug}/foto-${id}.jpg`, moment });
    }

    const { titel, soort, plaats, datum, omschrijving } = invoer;
    wijzigingen.set(`${PROJECT_MAP}/${slug}.json`, alsJson({ titel, soort, plaats, datum, omschrijving, fotos } satisfies ProjectBestand));

    const blijft = new Set(fotos.map((f) => f.bestand));
    for (const pad of oudePaden) {
      if (!blijft.has(pad) && pad.startsWith(`/fotos/projecten/${slug}/`)) wijzigingen.set(`src/content${pad}`, null);
    }
    return { wijzigingen, bericht: `project ${oud ? 'gewijzigd' : 'toegevoegd'}: ${titel}`, uitkomst: slug };
  });

  // Pas opruimen als alles vastligt: na een mislukte poging kan de eigenaar gewoon nog eens opslaan.
  for (const id of tijdelijk) await schijf.tijdelijk.wis(id);
  return slug;
}

export async function verwijderProject(slug: string): Promise<void> {
  await wijzig(async () => {
    const { titel } = await leesProject(slug);
    const fotos = [...(await schijf.inhoud()).keys()].filter((p) => p.startsWith(`${PROJECT_FOTOS}/${slug}/`));
    const paden = [`${PROJECT_MAP}/${slug}.json`, ...fotos];
    return { wijzigingen: new Map(paden.map((p) => [p, null])), bericht: `project verwijderd: ${titel}`, uitkomst: undefined };
  });
}

export interface ReviewsInvoer {
  cijfer: string;
  aantal: number;
  items: { naam: string; tekst: string }[];
}

export async function bewaarReviews(invoer: ReviewsInvoer): Promise<void> {
  await wijzig(async () => {
    const oud = JSON.parse((await schijf.leesTekst(REVIEWS)) ?? '{}');
    // De Google-link blijft staan.
    return { wijzigingen: new Map([[REVIEWS, alsJson({ ...oud, ...invoer })]]), bericht: 'reviews bijgewerkt', uitkomst: undefined };
  });
}
