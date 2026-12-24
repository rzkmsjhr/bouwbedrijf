/**
 * Verkleinde foto's: /fotos/<breedte>/<map>/<bestand>.webp (en .jpg op 1200 voor social media).
 * Statisch op productie. Op staging per verzoek, zodat een net toegevoegde foto meteen zichtbaar is.
 */
import type { APIRoute, GetStaticPaths } from 'astro';
import { fotoAntwoord, versies } from '../../lib/fotos';
import { schijf } from '../../lib/schijf';

export const getStaticPaths: GetStaticPaths = async () =>
  (await schijf.alleFotos()).flatMap(versies).map(({ url }) => ({ params: { pad: url } }));

export const GET: APIRoute = ({ params }) => fotoAntwoord(params.pad);
