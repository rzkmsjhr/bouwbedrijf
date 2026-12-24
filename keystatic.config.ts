import { config, fields, collection, singleton } from '@keystatic/core';
import { projectenCollection, soortOpties } from './src/lib/cms/projecten-schema';

// Browser-safe: dit bestand zit ook in de /keystatic-bundel.
const getEnvVar = (key: string): string => {
  if (typeof process !== 'undefined' && process.env && process.env[key]) {
    return process.env[key]!;
  }
  try {
    return (import.meta as any).env?.[key] || '';
  } catch {
    return '';
  }
};

const storageMode = (getEnvVar('KEYSTATIC_STORAGE_KIND') as 'local' | 'github' | 'cloud') || 'local';
const repoOwner = getEnvVar('KEYSTATIC_REPO_OWNER');
const repoName = getEnvVar('KEYSTATIC_REPO_NAME');
const cloudProject = getEnvVar('KEYSTATIC_CLOUD_PROJECT');

const kop = (label = 'Kop') => fields.text({ label, validation: { isRequired: true } });
const tekst = (label = 'Tekst') => fields.text({ label, multiline: true });

export default config({
  storage:
    storageMode === 'github' && repoOwner && repoName
      ? {
          kind: 'github',
          // Keystatic edits the repo's default branch: make `staging` the default
          // branch on GitHub (docs/AGENCY_STANDARDS.md). It has no branch setting.
          repo: `${repoOwner}/${repoName}` as `${string}/${string}`,
        }
      : storageMode === 'cloud'
        ? { kind: 'cloud' }
        : { kind: 'local' },
  ...(cloudProject ? { cloud: { project: cloudProject } } : {}),
  locale: 'nl-NL',
  ui: {
    brand: { name: 'Bouwbedrijf A.W. Verberg' },
    navigation: {
      Inhoud: ['projecten', 'reviews', 'pages'],
      Instellingen: ['siteSettings', 'redirects'],
    },
  },
  collections: {
    projecten: projectenCollection,
    pages: collection({
      label: "Pagina's",
      slugField: 'slug',
      path: 'src/content/pages/*',
      format: { data: 'json' },
      schema: {
        slug: fields.slug({ name: { label: 'Webadres' } }),
        title: fields.text({ label: 'Titel in Google en het browsertabblad', validation: { isRequired: true } }),
        description: fields.text({ label: 'Omschrijving voor Google', multiline: true }),
        seo: fields.object(
          {
            schemaType: fields.select({
              label: 'Soort pagina',
              options: [
                { label: 'Gewone pagina', value: 'WebPage' },
                { label: 'Over ons', value: 'AboutPage' },
                { label: 'Contact', value: 'ContactPage' },
                { label: 'Overzicht', value: 'CollectionPage' },
                { label: 'Veelgestelde vragen', value: 'FAQPage' },
              ],
              defaultValue: 'WebPage',
            }),
            ogImage: fields.text({ label: 'Foto bij delen (webadres)' }),
            noindex: fields.checkbox({ label: 'Verbergen voor zoekmachines', defaultValue: false }),
            faqs: fields.array(
              fields.object({ question: fields.text({ label: 'Vraag' }), answer: tekst('Antwoord') }),
              { label: 'Vragen en antwoorden voor Google', itemLabel: (props) => props.fields.question.value || 'Vraag' }
            ),
          },
          { label: 'Zoekmachines' }
        ),
        sections: fields.blocks(
          {
            hero: {
              label: 'Opening',
              itemLabel: (props) => `Opening: ${props.fields.titel.value}`,
              schema: fields.object({
                titel: kop('Titel'),
                tekst: tekst(),
                project: fields.relationship({
                  label: 'Project in het huis',
                  description: 'Leeg: het nieuwste project met een foto.',
                  collection: 'projecten',
                }),
              }),
            },
            projecten: {
              label: 'Projecten',
              schema: fields.object({
                kop: kop(),
                tekst: tekst(),
                aantal: fields.integer({
                  label: 'Aantal projecten dat meteen zichtbaar is',
                  defaultValue: 8,
                  validation: { min: 1, max: 40 },
                }),
              }),
            },
            reviews: {
              label: 'Google reviews',
              schema: fields.object({ kop: kop() }),
            },
            diensten: {
              label: 'Diensten',
              schema: fields.object({
                kop: kop(),
                tekst: tekst(),
                items: fields.array(
                  fields.object({
                    soort: fields.select({ label: 'Soort werk', options: soortOpties, defaultValue: 'aanbouw' }),
                    titel: kop('Naam'),
                    tekst: tekst(),
                  }),
                  { label: 'Diensten', itemLabel: (props) => props.fields.titel.value || 'Dienst' }
                ),
              }),
            },
            over: {
              label: 'Over Aron',
              schema: fields.object({
                kop: kop(),
                tekst: tekst(),
                foto: fields.image({ label: 'Foto', directory: 'src/content/fotos/paginas', publicPath: '/fotos/paginas/' }),
                fotoTekst: fields.text({ label: 'Tekst bij de foto' }),
                citaat: tekst('Zin uit een review'),
                citaatVan: fields.text({ label: 'Wie schreef dat?' }),
              }),
            },
            offerte: {
              label: 'Offerte en contact',
              schema: fields.object({ kop: kop(), tekst: tekst() }),
            },
            tekst: {
              label: 'Tekstblok',
              schema: fields.object({ kop: kop(), tekst: tekst() }),
            },
          },
          { label: 'Onderdelen van de pagina' }
        ),
      },
    }),
  },
  singletons: {
    reviews: singleton({
      label: 'Google reviews',
      path: 'src/content/settings/reviews',
      format: { data: 'json' },
      schema: {
        cijfer: fields.text({ label: 'Cijfer op Google', description: 'Bijvoorbeeld 5,0' }),
        aantal: fields.integer({ label: 'Aantal reviews op Google' }),
        link: fields.url({ label: 'Link naar de Google-pagina' }),
        items: fields.array(
          fields.object({
            naam: fields.text({ label: 'Naam, zoals op Google', validation: { isRequired: true } }),
            tekst: tekst('Tekst, letterlijk zoals op Google'),
          }),
          { label: 'Reviews', itemLabel: (props) => props.fields.naam.value || 'Review' }
        ),
      },
    }),
    siteSettings: singleton({
      label: 'Bedrijfsgegevens',
      path: 'src/content/settings/site',
      format: { data: 'json' },
      schema: {
        agencyName: fields.text({ label: 'Bedrijfsnaam' }),
        tagline: fields.text({ label: 'Korte zin onder het logo' }),
        contactEmail: fields.text({ label: 'E-mailadres' }),
        contactPhone: fields.text({ label: 'Telefoonnummer' }),
        whatsapp: fields.checkbox({
          label: 'WhatsApp-knop tonen',
          description: 'Alleen aanzetten als het telefoonnummer ook op WhatsApp bereikbaar is.',
          defaultValue: false,
        }),
        location: fields.text({ label: 'Plaats', description: 'Alleen de plaatsnaam, geen adres.' }),
        siteDescription: fields.text({ label: 'Omschrijving voor Google', multiline: true }),
        defaultOgImage: fields.text({ label: 'Standaardfoto bij delen (webadres)' }),
        socialProfiles: fields.array(fields.url({ label: 'Webadres' }), {
          label: 'Social media',
          itemLabel: (props) => props.value || 'Profiel',
        }),
      },
    }),
    redirects: singleton({
      label: 'Doorverwijzingen',
      path: 'src/content/settings/redirects',
      format: { data: 'json' },
      schema: {
        rules: fields.array(
          fields.object({
            from: fields.text({ label: 'Oud adres', validation: { isRequired: true } }),
            to: fields.text({ label: 'Nieuw adres', validation: { isRequired: true } }),
            permanent: fields.checkbox({ label: 'Blijvend', defaultValue: true }),
          }),
          {
            label: 'Doorverwijzingen',
            itemLabel: (props) => `${props.fields.from.value || '?'} naar ${props.fields.to.value || '?'}`,
          }
        ),
      },
    }),
  },
});
