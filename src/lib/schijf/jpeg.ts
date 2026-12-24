/**
 * Haalt alle metadata uit een jpg (EXIF met de locatie, opmerkingen, voorbeeldplaatjes) en leest de
 * afmetingen. Voor Workers, waar sharp niet draait. De browser heeft de foto dan al verkleind en
 * rechtop gezet (verklein() in src/lib/beheer/client.ts).
 */
export function schoneJpg(data: Buffer): { jpg: Buffer; breedte: number; hoogte: number } {
  const fout = () => new Error('Geen geldige jpg');
  if (data.length < 4 || data.readUInt16BE(0) !== 0xffd8) throw fout();
  const delen = [data.subarray(0, 2)];
  let maat: { breedte: number; hoogte: number } | undefined;
  let i = 2;
  while (i + 4 <= data.length) {
    if (data[i] !== 0xff) throw fout();
    const soort = data[i + 1]!;
    if (soort === 0xff) {
      i++; // opvulling
      continue;
    }
    if (soort === 0xda) {
      // Vanaf hier staat alleen nog beeld.
      if (!maat?.breedte || !maat.hoogte || Math.max(maat.breedte, maat.hoogte) > 6000) throw fout();
      return { jpg: Buffer.concat([...delen, data.subarray(i)]), ...maat };
    }
    const eind = i + 2 + data.readUInt16BE(i + 2);
    if (eind > data.length || eind < i + 4) throw fout();
    // SOF0 tot en met SOF15, behalve de tabellen DHT, JPG en DAC.
    if (soort >= 0xc0 && soort <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(soort) && eind >= i + 9) {
      maat = { hoogte: data.readUInt16BE(i + 5), breedte: data.readUInt16BE(i + 7) };
    }
    // APP1 tot en met APP13, APP15 en opmerkingen vallen weg. APP0 (JFIF) en APP14 (kleur) horen bij het beeld.
    const metadata = (soort >= 0xe1 && soort <= 0xef && soort !== 0xee) || soort === 0xfe;
    if (!metadata) delen.push(data.subarray(i, eind));
    i = eind;
  }
  throw fout();
}
