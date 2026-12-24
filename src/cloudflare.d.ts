/** Modules die alleen in een build voor Cloudflare bestaan (src/integrations/cloudflare.ts). */
declare module 'cloudflare:workers' {
  export const env: Record<string, unknown>;
}
declare module 'virtual:site-inhoud' {
  /** JSON-bestanden onder src/content: pad en inhoud. */
  export const teksten: Record<string, string>;
  /** Beheerde bestanden (isBeheerd): pad en blob-SHA. */
  export const shas: Record<string, string>;
  /** Foto's, als pad binnen src/content/fotos. */
  export const fotos: Record<string, { breedte: number; hoogte: number }>;
  /** false tijdens de build: die leest nooit wijzigingen uit KV. */
  export const metKv: boolean;
}
