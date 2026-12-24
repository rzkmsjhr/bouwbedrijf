/**
 * Toegang tot /beheer, het scherm waarmee de eigenaar projecten en reviews bijwerkt.
 *
 *   open        dev-server zonder wachtwoord
 *   wachtwoord  BEHEER_WACHTWOORD is gezet: inloggen, daarna 30 dagen ingelogd op dat toestel
 *   uit         overal 404: geen wachtwoord, een half ingevulde GitHub-opslag, of productie zonder GitHub
 *
 * Productie is statisch en leest de content bij de build. Wat /beheer daar alleen op schijf zet, komt
 * niet op de site en verdwijnt bij de volgende uitrol. Daarom moet /beheer daar op GitHub opslaan
 * (github.ts): elke wijziging is dan een commit, en die commit start een nieuwe build.
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { APIContext, AstroCookies } from 'astro';
import { BEHEER_WACHTWOORD } from 'astro:env/server';
import { HttpError } from '../security/http';
import { getSiteEnv } from '../site';
import { githubStand } from './github';

const COOKIE = 'beheer';
const GELDIG_SECONDEN = 60 * 60 * 24 * 30;
const MIN_LENGTE = 10;

function wachtwoord(): string | undefined {
  const w = BEHEER_WACHTWOORD?.trim();
  if (!w) return undefined;
  if (w.length < MIN_LENGTE) {
    console.error(`[beheer] BEHEER_WACHTWOORD moet minstens ${MIN_LENGTE} tekens hebben. /beheer staat uit.`);
    return undefined;
  }
  return w;
}

export function beheerModus(): 'open' | 'wachtwoord' | 'uit' {
  const github = githubStand();
  if (github === 'fout' || (getSiteEnv() === 'production' && github === 'uit')) return 'uit';
  if (wachtwoord()) return 'wachtwoord';
  return getSiteEnv() === 'development' && !BEHEER_WACHTWOORD ? 'open' : 'uit';
}

const gelijk = (a: string, b: string) =>
  timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

export const wachtwoordKlopt = (poging: string) => !!wachtwoord() && gelijk(poging, wachtwoord()!);

/** Het wachtwoord is de sleutel: een nieuw wachtwoord logt alle toestellen uit. */
const teken = (verloopt: string) => createHmac('sha256', wachtwoord() ?? '').update(`beheer-v1.${verloopt}`).digest('base64url');

export function logIn(ctx: APIContext): void {
  const verloopt = String(Math.floor(Date.now() / 1000) + GELDIG_SECONDEN);
  ctx.cookies.set(COOKIE, `${verloopt}.${teken(verloopt)}`, {
    path: '/',
    httpOnly: true,
    sameSite: 'strict',
    secure: ctx.url.protocol === 'https:' || ctx.site?.protocol === 'https:',
    maxAge: GELDIG_SECONDEN,
  });
}

export const logUit = (ctx: APIContext) => ctx.cookies.delete(COOKIE, { path: '/' });

export function isIngelogd(cookies: AstroCookies): boolean {
  const modus = beheerModus();
  if (modus !== 'wachtwoord') return modus === 'open';
  const [verloopt = '', handtekening = ''] = (cookies.get(COOKIE)?.value ?? '').split('.');
  return /^\d+$/.test(verloopt) && Number(verloopt) > Date.now() / 1000 && gelijk(handtekening, teken(verloopt));
}

/** Voor defineJsonEndpoint: `enabled` en `guard` van elke beheerroute. */
export const beheerAan = () => beheerModus() !== 'uit';
export const alleenIngelogd = (ctx: APIContext) => {
  if (!isIngelogd(ctx.cookies)) throw new HttpError(401, 'Log opnieuw in.');
};
