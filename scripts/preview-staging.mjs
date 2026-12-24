#!/usr/bin/env node
/**
 * Runs the site locally the way staging runs it: production build, SITE_ENV=staging, content rendered
 * per request, /beheer behind a password. Open to this computer only.
 *
 *   npm run preview:staging            build, then serve on http://localhost:4330
 *   npm run preview:staging -- --skip-build
 *
 * BEHEER_WACHTWOORD and PORT can be overridden from the shell. The password below is for this local
 * preview only: every real environment sets its own (docs/BEHEER.md).
 */
import { spawnSync, spawn } from 'node:child_process';

const port = process.env.PORT || '4330';
const env = {
  ...process.env,
  SITE_ENV: 'staging',
  ENABLE_AI_COPILOT: 'false',
  SITE_URL: `http://localhost:${port}`,
  BEHEER_WACHTWOORD: process.env.BEHEER_WACHTWOORD || 'lokale-proef-tiel',
  HOST: 'localhost',
  PORT: port,
};

if (!process.argv.includes('--skip-build')) {
  const build = spawnSync(process.execPath, ['node_modules/astro/bin/astro.mjs', 'build'], { env, stdio: 'inherit' });
  if (build.status !== 0) process.exit(build.status ?? 1);
}
console.log(`\nHomepage: http://localhost:${port}/\nBeheer:   http://localhost:${port}/beheer\n`);
const server = spawn(process.execPath, ['dist/server/entry.mjs'], { env, stdio: 'inherit' });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill());
server.on('exit', (code) => process.exit(code ?? 0));
