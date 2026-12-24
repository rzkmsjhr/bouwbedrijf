/**
 * Opslag van /beheer op GitHub. GitHub is de bron, src/content op de server is een werkkopie:
 *
 *   ververs()   haalt op wat er op GitHub anders is dan op schijf
 *   legVast()   zet alle bestanden van één wijziging samen in één commit
 *
 * De host bouwt de site opnieuw bij elke commit op de branch. Uitleg en instellen: docs/BEHEER.md.
 */
import { BEHEER_GITHUB_BRANCH, BEHEER_GITHUB_REPO, BEHEER_GITHUB_TOKEN } from 'astro:env/server';
import { HttpError } from '../security/http';
import { schijf } from '../schijf';
import { getSiteEnv } from '../site';
import { blobSha, isBeheerd, REVIEWS, type Wijzigingen } from './inhoud';

interface Hoofd {
  commit: string;
  tree: string;
  /** Beheerde bestanden in deze commit: pad en blob-SHA. */
  bestanden: Map<string, string>;
}

const TEGELIJK = 4;
const NIET_GELUKT = 'Opslaan op GitHub is niet gelukt.';

/**
 * De dev-server slaat altijd lokaal op, ook met een ingevuld .env: ververs() verwijdert bestanden
 * die niet op GitHub staan, en dat mag nooit het werk van een ontwikkelaar zijn.
 */
export function githubStand(): 'aan' | 'uit' | 'fout' {
  if (getSiteEnv() === 'development') return 'uit';
  const [repo, branch, token] = [BEHEER_GITHUB_REPO, BEHEER_GITHUB_BRANCH, BEHEER_GITHUB_TOKEN].map((v) => v?.trim());
  if (!repo && !branch && !token) return 'uit';
  if (token && branch && /^[\w.-]+\/[\w.-]+$/.test(repo ?? '') && /^[\w./-]+$/.test(branch)) return 'aan';
  console.error('[beheer] BEHEER_GITHUB_REPO (eigenaar/naam), BEHEER_GITHUB_BRANCH en BEHEER_GITHUB_TOKEN horen alle drie goed ingevuld te zijn. /beheer staat uit.');
  return 'fout';
}
export const githubAan = () => githubStand() === 'aan';

class GithubFout extends HttpError {
  constructor(readonly github: number) {
    super(503, NIET_GELUKT);
  }
}

async function vraag(methode: string, pad: string, body?: unknown, accept = 'application/vnd.github+json'): Promise<Response> {
  let antwoord: Response;
  try {
    antwoord = await fetch(`https://api.github.com/repos/${BEHEER_GITHUB_REPO!.trim()}/git/${pad}`, {
      method: methode,
      headers: {
        Accept: accept,
        Authorization: `Bearer ${BEHEER_GITHUB_TOKEN!.trim()}`,
        'User-Agent': 'site-beheer',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(methode === 'GET' ? 20_000 : 60_000),
    });
  } catch (err) {
    console.error(`[beheer] GitHub niet bereikbaar (${methode} ${pad}):`, err);
    throw new GithubFout(0);
  }
  if (!antwoord.ok) {
    // Alleen in het serverlog. 401: token verlopen. 403 of 404: geen toegang tot de repo. 422: branch beschermd.
    const reden = await antwoord.json().then((j) => j?.message, () => '');
    console.error(`[beheer] GitHub gaf ${antwoord.status} op ${methode} ${pad}: ${reden}`);
    throw new GithubFout(antwoord.status);
  }
  return antwoord;
}

const json = async <T>(methode: string, pad: string, body?: unknown) => (await vraag(methode, pad, body)).json() as Promise<T>;

async function perVier<T>(items: T[], werk: (item: T) => Promise<void>): Promise<void> {
  const rij = [...items];
  await Promise.all(
    Array.from({ length: TEGELIJK }, async () => {
      for (let item = rij.shift(); item !== undefined; item = rij.shift()) await werk(item);
    })
  );
}

let laatste: Hoofd | undefined;
// GitHub kan vlak na een commit nog even de vorige teruggeven. Die negeren we dan.
let vorige: { commit: string; tot: number } | undefined;

async function leesHoofd(): Promise<Hoofd> {
  const ref = await json<{ object: { sha: string } }>('GET', `ref/heads/${BEHEER_GITHUB_BRANCH!.trim()}`);
  const commit = ref.object.sha;
  if (laatste && (laatste.commit === commit || (vorige?.commit === commit && Date.now() < vorige.tot))) return laatste;

  const { tree } = await json<{ tree: { sha: string } }>('GET', `commits/${commit}`);
  const boom = await json<{ truncated: boolean; tree: { path: string; type: string; sha: string }[] }>('GET', `trees/${tree.sha}?recursive=1`);
  const bestanden = new Map(boom.tree.filter((t) => t.type === 'blob' && isBeheerd(t.path)).map((t) => [t.path, t.sha]));
  // Zonder deze controle zou een verkeerde repo of branch alle projecten op schijf wissen.
  if (boom.truncated || !bestanden.has(REVIEWS)) {
    console.error(`[beheer] ${REVIEWS} staat niet op deze branch. Controleer BEHEER_GITHUB_REPO en BEHEER_GITHUB_BRANCH.`);
    throw new GithubFout(0);
  }
  laatste = { commit, tree: tree.sha, bestanden };
  return laatste;
}

/** Maakt de schijf gelijk aan GitHub. Meestal is er niets veranderd en kost dit één verzoek. */
export async function ververs(): Promise<void> {
  const { bestanden } = await leesHoofd();
  const lokaal = await schijf.inhoud();
  const nodig = [...bestanden].filter(([pad, sha]) => lokaal.get(pad) !== sha);
  const weg = [...lokaal.keys()].filter((pad) => !bestanden.has(pad));
  if (!nodig.length && !weg.length) return;

  const opgehaald = new Map<string, Buffer>();
  await perVier(nodig, async ([pad, sha]) => {
    const antwoord = await vraag('GET', `blobs/${sha}`, undefined, 'application/vnd.github.raw+json');
    opgehaald.set(pad, Buffer.from(await antwoord.arrayBuffer()));
  });
  // Eerst foto's, dan de projecten die ernaar verwijzen, dan opruimen.
  const volgorde = [...opgehaald].sort(([a], [b]) => Number(a.endsWith('.json')) - Number(b.endsWith('.json')));
  await schijf.schrijf(new Map<string, Buffer | null>([...volgorde, ...weg.map((pad) => [pad, null] as const)]));
}

/** Zet de wijzigingen in één commit op de branch. Pas als dit lukt, mag de schijf mee veranderen. */
export async function legVast(wijzigingen: Wijzigingen, bericht: string): Promise<void> {
  const nieuw = [...wijzigingen].filter((w): w is [string, Buffer] => w[1] !== null);
  const shas = new Map(nieuw.map(([pad, data]) => [pad, blobSha(pad, data)]));
  const geupload = new Set<string>();

  for (let poging = 1; ; poging++) {
    const hoofd = await leesHoofd();
    const anders = nieuw.filter(([pad]) => hoofd.bestanden.get(pad) !== shas.get(pad));
    const weg = [...wijzigingen.keys()].filter((pad) => wijzigingen.get(pad) === null && hoofd.bestanden.has(pad));
    if (!anders.length && !weg.length) return;

    await perVier(anders.filter(([pad]) => !geupload.has(pad)), async ([pad, data]) => {
      const { sha } = await json<{ sha: string }>('POST', 'blobs', { content: data.toString('base64'), encoding: 'base64' });
      shas.set(pad, sha);
      geupload.add(pad);
    });
    const tree = await json<{ sha: string }>('POST', 'trees', {
      base_tree: hoofd.tree,
      tree: [
        ...anders.map(([pad]) => ({ path: pad, mode: '100644', type: 'blob', sha: shas.get(pad) })),
        ...weg.map((pad) => ({ path: pad, mode: '100644', type: 'blob', sha: null })),
      ],
    });
    const commit = await json<{ sha: string }>('POST', 'commits', { message: bericht, tree: tree.sha, parents: [hoofd.commit] });

    try {
      await json('PATCH', `refs/heads/${BEHEER_GITHUB_BRANCH!.trim()}`, { sha: commit.sha, force: false });
    } catch (err) {
      const nu = (await leesHoofd()).commit;
      // Staat de branch al op onze commit, dan is alleen het antwoord zoekgeraakt.
      if (nu !== commit.sha) {
        // Iemand anders was net eerder: opnieuw, bovenop die commit. Anders is er iets echt mis.
        if (nu !== hoofd.commit && poging < 3) continue;
        throw err;
      }
    }

    const bestanden = new Map(hoofd.bestanden);
    for (const [pad] of anders) bestanden.set(pad, shas.get(pad)!);
    for (const pad of weg) bestanden.delete(pad);
    laatste = { commit: commit.sha, tree: tree.sha, bestanden };
    vorige = { commit: hoofd.commit, tot: Date.now() + 60_000 };
    return;
  }
}
