/**
 * Site-wide environment helpers for SEO: which environment this build is, whether
 * search engines may index it, and how to build absolute URLs.
 */
import { SITE_ENV } from 'astro:env/server';

export type SiteEnv = 'production' | 'staging' | 'development';

/**
 * SITE_ENV when set (it is baked in at build time). Otherwise the dev server is development and
 * every build is production, so a staging deployment must set SITE_ENV=staging.
 */
export function getSiteEnv(): SiteEnv {
  if (SITE_ENV) return SITE_ENV;
  if (import.meta.env.DEV) return 'development';
  return 'production';
}

/** Only production may be indexed. Staging and dev get noindex and a disallow-all robots.txt. */
export function isIndexable(): boolean {
  return getSiteEnv() === 'production';
}

/** Absolute URL for a path. Falls back to localhost when SITE_URL isn't configured. */
export function absoluteUrl(path: string, site: URL | undefined): string {
  return new URL(path, site ?? 'http://localhost:4321').href;
}
