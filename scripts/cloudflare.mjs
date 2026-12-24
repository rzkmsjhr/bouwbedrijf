#!/usr/bin/env node
/**
 * Cloudflare Workers (docs/CLOUDFLARE.md).
 *
 *   npm run cloudflare:build      build the preview (SITE_ENV=staging) into dist-cloudflare/
 *   npm run cloudflare:preview    build, then run it in the Workers runtime on http://localhost:4340
 *   npm run cloudflare:deploy     build, show the Cloudflare account, ask, then put it online
 *
 * The /beheer password is in .dev.vars, which git ignores. If that file doesn't exist, it is made here
 * with a random password. A deploy sends its contents to Cloudflare as secrets.
 */
import { spawnSync } from 'node:child_process';
import { randomInt } from 'node:crypto';
import fs from 'node:fs';
import { createInterface } from 'node:readline/promises';

const opdracht = process.argv[2];
if (!['build', 'preview', 'deploy'].includes(opdracht)) {
  console.error('Use: node scripts/cloudflare.mjs build | preview | deploy');
  process.exit(1);
}
const POORT = '4340';
const GEHEIM = '.dev.vars';

function draai(bestand, args, env = {}) {
  const { status } = spawnSync(process.execPath, [bestand, ...args], { stdio: 'inherit', env: { ...process.env, ...env } });
  if (status !== 0) process.exit(status ?? 1);
}
const wrangler = (...args) => draai('node_modules/wrangler/bin/wrangler.js', args);

if (opdracht !== 'build' && !fs.existsSync(GEHEIM)) {
  const letters = 'abcdefghjkmnpqrstuvwxyz23456789';
  const deel = () => Array.from({ length: 4 }, () => letters[randomInt(letters.length)]).join('');
  fs.writeFileSync(GEHEIM, `BEHEER_WACHTWOORD="tiel-${deel()}-${deel()}-${deel()}"\n`);
  console.log(`Made ${GEHEIM} with a new password for /beheer.`);
}

draai('node_modules/astro/bin/astro.mjs', ['build'], { DEPLOY_TARGET: 'cloudflare', SITE_ENV: process.env.SITE_ENV || 'staging' });

if (opdracht === 'preview') {
  console.log(`\nHomepage: http://localhost:${POORT}/\nBeheer:   http://localhost:${POORT}/beheer  (password: ${GEHEIM})\n`);
  wrangler('dev', '--port', POORT, '--ip', 'localhost');
}
if (opdracht === 'deploy') {
  wrangler('whoami');
  const vraag = createInterface({ input: process.stdin, output: process.stdout });
  const antwoord = await vraag.question('\nThe site goes online in the account above. Is that the right one? (yes/no) ');
  vraag.close();
  if (!/^y(es)?$/i.test(antwoord.trim())) {
    console.log('Nothing deployed. Switch accounts with: npx wrangler logout, then npx wrangler login');
    process.exit(1);
  }
  wrangler('deploy', '--secrets-file', GEHEIM);
}
