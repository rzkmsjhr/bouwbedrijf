/** Browserkant van /beheer: verzoeken naar /api/beheer/* met foutmeldingen in gewoon Nederlands. */

const MELDINGEN: Record<number, string> = {
  0: 'Geen verbinding. Controleer uw internet en probeer het opnieuw.',
  400: 'Niet alles is goed ingevuld. Controleer de velden.',
  401: 'U bent niet meer ingelogd. Open het beheer opnieuw en log in.',
  403: 'Dit verzoek is tegengehouden. Laad de pagina opnieuw.',
  404: 'Dit bestaat niet meer. Ga terug naar het overzicht.',
  413: 'Deze foto is te groot.',
  503: 'Opslaan lukt nu niet. Wat u hebt ingevuld staat er nog. Probeer het over een paar minuten opnieuw.',
  429: 'Dat ging te snel achter elkaar. Wacht een paar minuten en probeer het opnieuw.',
};

export async function verstuur<T>(route: string, data: unknown): Promise<T> {
  let antwoord: Response;
  try {
    antwoord = await fetch(`/api/beheer/${route}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  } catch {
    throw new Error(MELDINGEN[0]);
  }
  const inhoud = await antwoord.json().catch(() => ({}));
  if (antwoord.ok) return inhoud as T;
  // 422 komt alleen uit onze eigen beheerroutes en is al Nederlands.
  if (antwoord.status === 422 && inhoud.error) throw new Error(inhoud.error);
  throw new Error(MELDINGEN[antwoord.status] ?? 'Er ging iets mis. Probeer het zo nog eens.');
}

/** Verkleint een foto in de browser, zodat uploaden ook met weinig bereik op de bouw lukt. */
export async function verklein(bestand: File, max = 2000): Promise<{ data: string; url: string }> {
  let beeld: ImageBitmap;
  try {
    beeld = await createImageBitmap(bestand, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('Deze foto kan niet worden geopend. Kies een JPG of PNG.');
  }
  const schaal = Math.min(1, max / Math.max(beeld.width, beeld.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(beeld.width * schaal);
  canvas.height = Math.round(beeld.height * schaal);
  canvas.getContext('2d')!.drawImage(beeld, 0, 0, canvas.width, canvas.height);
  beeld.close();
  const blob = await new Promise<Blob | null>((klaar) => canvas.toBlob(klaar, 'image/jpeg', 0.86));
  canvas.width = 0; // geeft het geheugen op oudere telefoons meteen vrij
  if (!blob) throw new Error('Deze foto kan niet worden geopend. Kies een JPG of PNG.');
  const data = await new Promise<string>((klaar, fout) => {
    const lezer = new FileReader();
    lezer.onload = () => klaar(String(lezer.result).split(',')[1] ?? '');
    lezer.onerror = () => fout(new Error('Deze foto kan niet worden gelezen.'));
    lezer.readAsDataURL(blob);
  });
  return { data, url: URL.createObjectURL(blob) };
}
