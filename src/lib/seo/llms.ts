/**
 * Builds /llms.txt and /llms-full.txt (https://llmstxt.org) from the Keystatic
 * page JSON, so AI assistants and answer engines get a clean, link-rich summary of
 * the site (GEO). Pages marked noindex are left out.
 */
import { getAllPages, getSiteSettings } from '../keystatic';
import { getZichtbareProjecten } from '../projecten';
import { absoluteUrl } from '../site';

type Value = Record<string, unknown>;

const HEADING_KEYS = ['kop', 'titel'];
const TEXT_KEYS = ['tekst'];
const ITEM_TITLE_KEYS = ['titel', 'naam'];
const ITEM_SKIP_KEYS = new Set(['soort']);

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** One line of plain text (no markdown structure) for list items and link descriptions. */
const oneLine = (v: string) => v.replace(/\s+/g, ' ').trim();

function itemToBullet(item: Value): string | undefined {
  const titleKey = ITEM_TITLE_KEYS.find((k) => str(item[k]));
  const title = titleKey ? str(item[titleKey]) : '';
  const rest = Object.entries(item)
    .filter(([k, v]) => k !== titleKey && !ITEM_SKIP_KEYS.has(k) && str(v))
    .map(([, v]) => oneLine(str(v)));
  if (!title && rest.length === 0) return undefined;
  return `- ${title ? `**${oneLine(title)}**` : ''}${title && rest.length ? ': ' : ''}${rest.join(' · ')}`;
}

/** Converts one section block to markdown. Works for any section shape, including new ones. */
export function sectionToMarkdown(section: { discriminant: string; value: Value }): string {
  const v = section.value ?? {};
  const lines: string[] = [];
  const heading = HEADING_KEYS.map((k) => str(v[k])).find(Boolean);
  if (heading) lines.push(`## ${oneLine(heading)}`, '');
  for (const key of TEXT_KEYS) {
    const text = str(v[key]);
    if (text && text !== heading) lines.push(text, '');
  }
  for (const value of Object.values(v)) {
    if (Array.isArray(value) && value.length && typeof value[0] === 'object') {
      const bullets = (value as Value[]).map(itemToBullet).filter(Boolean);
      if (bullets.length) lines.push(...(bullets as string[]), '');
    }
  }
  return lines.join('\n').trim();
}

async function indexablePages() {
  const pages = await getAllPages();
  return pages
    .filter(({ entry }) => !entry.seo?.noindex)
    .sort((a, b) => (a.slug === 'home' ? -1 : b.slug === 'home' ? 1 : a.slug.localeCompare(b.slug)));
}

// Trailing slash matches Astro's default directory build format and the canonical URLs.
const pagePath = (slug: string) => (slug === 'home' ? '/' : `/${slug}/`);

export async function buildLlmsTxt(site: URL | undefined): Promise<string> {
  const settings = await getSiteSettings();
  const pages = await indexablePages();
  const name = settings?.agencyName || 'Website';
  const summary = settings?.siteDescription || settings?.tagline || '';

  const lines = [`# ${name}`, ''];
  if (summary) lines.push(`> ${oneLine(summary)}`, '');
  const contact = [
    settings?.contactEmail && `E-mail: ${settings.contactEmail}`,
    settings?.contactPhone && `Telefoon: ${settings.contactPhone}`,
    settings?.location && `Plaats: ${settings.location}`,
  ].filter(Boolean);
  if (contact.length) lines.push(contact.join(' · '), '');

  lines.push('## Pagina\'s', '');
  for (const { slug, entry } of pages) {
    const desc = entry.description ? `: ${oneLine(entry.description)}` : '';
    lines.push(`- [${oneLine(entry.title)}](${absoluteUrl(pagePath(slug), site)})${desc}`);
  }
  const projecten = await getZichtbareProjecten();
  if (projecten.length) {
    lines.push('', '## Projecten', '');
    for (const p of projecten) lines.push(`- [${oneLine(p.titel)}](${absoluteUrl(p.url, site)}): ${oneLine(p.omschrijving || p.soortLabel)}`);
  }
  lines.push('', '## Optioneel', '', `- [Volledige inhoud](${absoluteUrl('/llms-full.txt', site)}): alle pagina's en projecten als tekst`);
  return lines.join('\n') + '\n';
}

export async function buildLlmsFullTxt(site: URL | undefined): Promise<string> {
  const settings = await getSiteSettings();
  const pages = await indexablePages();
  const name = settings?.agencyName || 'Website';

  const out = [`# ${name}: volledige inhoud`, ''];
  if (settings?.siteDescription) out.push(`> ${oneLine(settings.siteDescription)}`, '');
  for (const { slug, entry } of pages) {
    out.push('---', '', `# ${oneLine(entry.title)}`, '', `URL: ${absoluteUrl(pagePath(slug), site)}`, '');
    if (entry.description) out.push(entry.description, '');
    for (const section of (entry.sections ?? []) as unknown as Array<{ discriminant: string; value: Value }>) {
      const md = sectionToMarkdown(section);
      if (md) out.push(md, '');
    }
  }
  for (const p of await getZichtbareProjecten()) {
    out.push('---', '', `# ${oneLine(p.titel)}`, '', `URL: ${absoluteUrl(p.url, site)}`, `Soort werk: ${p.soortLabel}${p.plaats ? ` · ${p.plaats}` : ''}`, '');
    if (p.omschrijving) out.push(p.omschrijving, '');
  }
  return out.join('\n').trim() + '\n';
}
