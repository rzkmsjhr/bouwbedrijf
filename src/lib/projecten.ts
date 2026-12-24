/** Projecten lezen: altijd nieuwste eerst, met afmetingen van de foto's. */
import { reader } from './keystatic';
import { leesFoto, type Foto } from './fotos';
import { SOORTEN, type Moment, type Soort } from './cms/projecten-schema';

export interface ProjectFoto extends Foto {
  moment: Moment;
  alt: string;
}

export interface Project {
  slug: string;
  url: string;
  titel: string;
  soort: Soort;
  soortLabel: string;
  plaats: string;
  datum: string;
  omschrijving: string;
  fotos: ProjectFoto[];
}

const MOMENT_TEKST: Record<Moment, string> = { geen: '', voor: 'voor het werk', tijdens: 'tijdens het werk', na: 'na het werk' };

export const soortLabel = (soort: string) => SOORTEN.find((s) => s.value === soort)?.label ?? 'Project';

export async function getProjecten(): Promise<Project[]> {
  const entries = await reader.collections.projecten.all();
  const projecten = await Promise.all(
    entries.map(async ({ slug, entry }): Promise<Project> => {
      const gelezen = await Promise.all(
        entry.fotos.map(async (f) => {
          const foto = await leesFoto(f.bestand);
          return foto && { ...foto, moment: f.moment };
        })
      );
      const aanwezig = gelezen.filter((f) => !!f);
      const plaats = entry.plaats.trim();
      return {
        slug,
        url: `/projecten/${slug}/`,
        titel: entry.titel,
        soort: entry.soort,
        soortLabel: soortLabel(entry.soort),
        plaats,
        datum: entry.datum,
        omschrijving: entry.omschrijving.trim(),
        fotos: aanwezig.map((f, i) => ({
          ...f,
          alt: [entry.titel, MOMENT_TEKST[f.moment] || (aanwezig.length > 1 ? `foto ${i + 1}` : '')].filter(Boolean).join(', '),
        })),
      };
    })
  );
  return projecten.sort((a, b) => b.datum.localeCompare(a.datum) || a.titel.localeCompare(b.titel, 'nl'));
}

/** Op de site staan alleen projecten met minstens één foto. /beheer toont ze allemaal. */
export async function getZichtbareProjecten(): Promise<Project[]> {
  return (await getProjecten()).filter((p) => p.fotos.length > 0);
}

/** De foto's voor een kaart: voor en na naast elkaar als beide er zijn, anders de eerste foto. */
export function kaartFotos(project: Project): ProjectFoto[] {
  const voor = project.fotos.find((f) => f.moment === 'voor');
  const na = project.fotos.find((f) => f.moment === 'na');
  return voor && na ? [voor, na] : project.fotos.slice(0, 1);
}
