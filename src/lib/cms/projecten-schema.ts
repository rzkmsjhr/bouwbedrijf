/**
 * Projecten: de soorten werk, de momenten van een foto en het Keystatic-schema.
 * De eigenaar gebruikt /beheer (docs/BEHEER.md). Dat scherm schrijft dezelfde JSON-bestanden
 * als Keystatic, dus beide blijven naast elkaar werken. Browser-safe: geen process.env.
 */
import { collection, fields } from '@keystatic/core';

export const SOORTEN = [
  { value: 'aanbouw', label: 'Aanbouw', meervoud: 'aanbouwen' },
  { value: 'renovatie', label: 'Renovatie', meervoud: 'renovaties' },
  { value: 'dakkapel', label: 'Dakkapel of dakopbouw', meervoud: 'dakkapellen en dakopbouwen' },
  { value: 'badkamer', label: 'Badkamer', meervoud: 'badkamers' },
  { value: 'timmerwerk', label: 'Timmerwerk', meervoud: 'timmerwerken' },
  { value: 'dakwerk', label: 'Dakwerk', meervoud: 'dakwerken' },
  { value: 'verbouwing', label: 'Complete verbouwing', meervoud: 'complete verbouwingen' },
] as const;

export type Soort = (typeof SOORTEN)[number]['value'];

export const MOMENTEN = [
  { value: 'geen', label: 'Geen label' },
  { value: 'voor', label: 'Voor' },
  { value: 'tijdens', label: 'Tijdens' },
  { value: 'na', label: 'Na' },
] as const;

export type Moment = (typeof MOMENTEN)[number]['value'];

/** Keystatic wil gewone { label, value }-objecten zonder extra velden. */
export const soortOpties = SOORTEN.map(({ label, value }) => ({ label, value }));
const momentOpties = MOMENTEN.map(({ label, value }) => ({ label, value }));

export const projectenCollection = collection({
  label: 'Projecten',
  slugField: 'titel',
  path: 'src/content/projecten/*',
  format: { data: 'json' },
  columns: ['titel', 'soort', 'datum'],
  schema: {
    titel: fields.slug({
      name: { label: 'Titel', validation: { isRequired: true } },
      slug: { label: 'Webadres', description: 'Kleine letters en streepjes. Als u dit verandert, werkt de oude link niet meer.' },
    }),
    soort: fields.select({ label: 'Soort werk', options: soortOpties, defaultValue: 'renovatie' }),
    plaats: fields.text({ label: 'Plaats', description: 'Alleen de plaatsnaam, geen adres. Mag leeg blijven.' }),
    datum: fields.date({ label: 'Datum', description: 'Het nieuwste project staat vooraan.', validation: { isRequired: true } }),
    omschrijving: fields.text({ label: 'Korte omschrijving', multiline: true }),
    fotos: fields.array(
      fields.object({
        bestand: fields.image({
          label: 'Foto',
          directory: 'src/content/fotos/projecten',
          publicPath: '/fotos/projecten/',
          validation: { isRequired: true },
        }),
        moment: fields.select({ label: 'Moment', options: momentOpties, defaultValue: 'geen' }),
      }),
      {
        label: "Foto's",
        description: 'De eerste foto staat groot op de site.',
        itemLabel: (props) => MOMENTEN.find((m) => m.value === props.fields.moment.value)?.label ?? 'Foto',
      }
    ),
  },
});
