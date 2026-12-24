/** Contactgegevens uit de bedrijfsgegevens, met de links die erbij horen. */
import { getPage, getSiteSettings } from './keystatic';

export interface Contact {
  naam: string;
  plaats: string;
  telefoon: string;
  telLink: string;
  email: string;
  whatsappLink: string | null;
  facebook: string | null;
}

/** "06 37563683" wordt "+31637563683". */
export function internationaal(telefoon: string): string {
  const cijfers = telefoon.replace(/[^\d+]/g, '');
  return cijfers.startsWith('+') ? cijfers : `+31${cijfers.replace(/^0/, '')}`;
}

export async function getContact(): Promise<Contact> {
  const s = await getSiteSettings();
  const telefoon = s?.contactPhone ?? '';
  const nummer = internationaal(telefoon);
  return {
    naam: s?.agencyName ?? '',
    plaats: s?.location ?? '',
    telefoon,
    telLink: `tel:${nummer}`,
    email: s?.contactEmail ?? '',
    whatsappLink: s?.whatsapp ? `https://wa.me/${nummer.slice(1)}` : null,
    facebook: s?.socialProfiles.find((u) => u?.includes('facebook.com')) ?? null,
  };
}

const ANKERS: Record<string, { id: string; label: string }> = {
  projecten: { id: 'projecten', label: 'Projecten' },
  reviews: { id: 'reviews', label: 'Reviews' },
  diensten: { id: 'diensten', label: 'Diensten' },
  over: { id: 'over', label: 'Over Aron' },
};

/** Menu-items voor de onderdelen die echt op de homepage staan, zodat een link nooit nergens heen gaat. */
export async function getMenu(): Promise<{ href: string; label: string }[]> {
  const home = await getPage('home');
  return (home?.sections ?? [])
    .map((s) => ANKERS[s.discriminant])
    .filter((a) => !!a)
    .map((a) => ({ href: `/#${a.id}`, label: a.label }));
}
