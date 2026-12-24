/**
 * Verkleinde foto's: /fotos/<breedte>/<map>/<bestand>.webp (en .jpg op 1200 voor social media).
 * Statisch op productie. Op staging per verzoek, zodat een net toegevoegde foto meteen zichtbaar is.
 */
import type { APIRoute, GetStaticPaths } from 'astro';
import { alleFotos, BREEDTES, DEEL_BREEDTE, fotoAntwoord } from '../../lib/fotos';

export const getStaticPaths: GetStaticPaths = () =>
  alleFotos().flatMap((bestand) => {
    const pad = bestand.replace(/\.[a-z]+$/i, '');
    return [
      ...BREEDTES.map((b) => ({ params: { pad: `${b}/${pad}.webp` } })),
      { params: { pad: `${DEEL_BREEDTE}/${pad}.jpg` } },
    ];
  });

export const GET: APIRoute = ({ params }) => fotoAntwoord(params.pad);
