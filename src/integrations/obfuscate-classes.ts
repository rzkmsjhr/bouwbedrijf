/**
 * Production build step that renames Tailwind classes to short names
 * (`md:grid-cols-3` → `k3vz`) in the built HTML and CSS, using the
 * `tailwindcss-obfuscator` package. Its options are set in astro.config.mjs.
 *
 * Why a post-build step and not the package's Vite plugin: the Vite plugin rewrites
 * class strings in source modules, so `cva()` / `cn()` would receive already-renamed
 * classes while the page renders, and tailwind-merge can't tell that `tw-a` and `tw-f`
 * are both paddings. Here every page is rendered first (merging works on real names),
 * and the package then rewrites the finished output.
 *
 * What gets renamed: classes that are (1) in a class attribute, (2) styled by our CSS,
 * and (3) not mentioned in any script or in a page rendered on request. That keeps hooks for third-party scripts
 * (`cf-turnstile`) and classes toggled from JS working. Script contents are never
 * changed, so CSP script hashes stay valid. JavaScript bundles (the Keystatic admin)
 * aren't touched either.
 *
 * HTML rendered on request still carries the original names. A few such pages (/beheer) are
 * fine: every class mentioned in their source files, or in a file they import, is kept.
 * Staging renders all content on request, so it is switched off there in astro.config.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import type { ObfuscatorOptions } from 'tailwindcss-obfuscator';
import {
  addClass,
  createContext,
  extractFromCss,
  extractFromGlob,
  extractFromHtml,
  transformCssPostcss,
  transformHtml,
} from 'tailwindcss-obfuscator/internals';

const SCRIPT_OR_STYLE = /<(script|style)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
const DATA_SCRIPT = /type=["']?application\/(ld\+)?json/i;

function walk(dir: string, ext: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, ext, out);
    else if (entry.name.endsWith(ext)) out.push(full);
  }
  return out;
}

/** Split HTML into markup and inline <style> blocks (both rewritable) and <script> blocks (never). */
function eachPart(
  html: string,
  onMarkup: (s: string) => string,
  onStyle: (css: string) => string,
  onScript: (js: string, attrs: string) => void,
): string {
  let out = '';
  let last = 0;
  for (const m of html.matchAll(SCRIPT_OR_STYLE)) {
    out += onMarkup(html.slice(last, m.index));
    const [whole, tag, attrs, body] = m;
    if (tag.toLowerCase() === 'style') {
      out += `<${tag}${attrs}>${onStyle(body)}</${tag}>`;
    } else {
      onScript(body, attrs);
      out += whole;
    }
    last = m.index! + whole.length;
  }
  return out + onMarkup(html.slice(last));
}

/** Every word in these source files and the local files they import, directly or not. */
function wordsInSources(files: string[]): Set<string> {
  const words = new Set<string>();
  const seen = new Set<string>();
  const queue = [...files];
  for (let file = queue.pop(); file; file = queue.pop()) {
    if (seen.has(file)) continue;
    seen.add(file);
    const text = fs.readFileSync(file, 'utf8');
    text.split(/[\s'"`{}]+/).forEach((w) => words.add(w));
    for (const [, spec] of text.matchAll(/(?:from|import)\s*\(?['"](\.[^'"]+)['"]/g)) {
      const base = path.resolve(path.dirname(file), spec!);
      const found = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((f) => fs.statSync(f, { throwIfNoEntry: false })?.isFile());
      if (!found) throw new Error(`[obfuscate-classes] Can't find ${spec}, imported by ${file}.`);
      if (/\.(astro|[jt]sx?)$/.test(found)) queue.push(found);
    }
  }
  return words;
}

export interface ObfuscateClassesOptions {
  enabled: boolean;
  /**
   * tailwindcss-obfuscator options, the same shape its Vite plugin takes. Used here:
   * `prefix`, `randomize`, `randomLength`, `classGenerator` (naming); `exclude`,
   * `include`, `filter`, `preserve.classes` (which classes may be renamed); `content`
   * (globs of source files: a class is renamed only if the package also finds it there).
   */
  obfuscator?: ObfuscatorOptions;
}

export default function obfuscateClasses(opts: ObfuscateClassesOptions): AstroIntegration {
  let onDemandPages: { pattern: string; entrypoint: string }[] = [];
  let outDir: URL;
  let root: URL;

  return {
    name: 'agency:obfuscate-classes',
    hooks: {
      'astro:config:done': ({ config }) => {
        outDir = config.outDir;
        root = config.root;
      },
      'astro:routes:resolved': ({ routes }) => {
        onDemandPages = routes
          .filter((r) => r.type === 'page' && r.origin !== 'internal' && !r.isPrerendered && !r.pattern.startsWith('/keystatic'))
          .map((r) => ({ pattern: r.pattern, entrypoint: r.entrypoint }));
      },
      'astro:build:done': async ({ dir, logger }) => {
        if (!opts.enabled) return;
        const onDemandWords = wordsInSources(onDemandPages.map((p) => path.resolve(fileURLToPath(root), p.entrypoint)));
        if (onDemandPages.length) {
          logger.info(`Keeping the classes of pages rendered on request: ${onDemandPages.map((p) => p.pattern).join(', ')}`);
        }

        const clientDir = fileURLToPath(dir);
        const html = new Map(walk(clientDir, '.html').map((f) => [f, fs.readFileSync(f, 'utf8')]));
        const css = new Map(walk(clientDir, '.css').map((f) => [f, fs.readFileSync(f, 'utf8')]));

        // 1. Collect classes used in markup (with counts), classes styled in CSS, and words in scripts.
        const used = new Map<string, number>();
        const styled = new Set<string>();
        const scriptWords = new Set<string>();
        const collectCss = (text: string) => extractFromCss(text, '').forEach((c) => styled.add(c));
        css.forEach(collectCss);
        for (const [file, page] of html) {
          eachPart(
            page,
            (markup) => {
              extractFromHtml(markup, file).forEach((c) => used.set(c, (used.get(c) ?? 0) + 1));
              return markup;
            },
            (style) => (collectCss(style), style),
            (js, attrs) => {
              // JSON-LD and other data blocks never touch the DOM, so their words can't be class hooks.
              if (!DATA_SCRIPT.test(attrs)) js.split(/[^\w:\/\[\]\.\-!%#()&]+/).forEach((w) => scriptWords.add(w));
            },
          );
        }

        // Optional: only classes the package also finds in the source files (`content` globs).
        const { content, ...options } = opts.obfuscator ?? {};
        let inSource: Set<string> | undefined;
        if (content?.length) {
          const results = await extractFromGlob(content, { cwd: fileURLToPath(root) });
          inSource = new Set(results.flatMap((r) => r.classes));
        }

        // 2. Map: hand the package the safe classes, most-used first. The package applies
        // `exclude` / `include` / `filter` and creates the names.
        const ctx = createContext({ prefix: 'tw-', ...options }, 'production');
        // With a short or empty prefix a new name could equal a class we keep (`group`,
        // `cf-turnstile`, a CookieYes class), so draw again until it's unused.
        const taken = new Set([...used.keys(), ...styled]);
        const generate = ctx.options.classGenerator;
        ctx.options.classGenerator = (index, original) => {
          let name = generate(index, original);
          while (taken.has(name)) name = generate(index, original);
          taken.add(name);
          return name;
        };
        const candidates = [...used.entries()]
          .filter(([cls]) => styled.has(cls) && !scriptWords.has(cls) && !onDemandWords.has(cls) && (!inSource || inSource.has(cls)))
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
        for (const [cls] of candidates) addClass(ctx, cls, 'build');
        const map = ctx.classMap;

        // 3. Rewrite CSS files, then each page's markup and inline styles.
        const rewriteCss = (text: string, file: string) => transformCssPostcss(text, file, map, { sourcemap: false }).transformed;
        let before = 0;
        let after = 0;
        for (const [file, text] of css) {
          const next = rewriteCss(text, file);
          before += text.length;
          after += next.length;
          fs.writeFileSync(file, next);
        }
        for (const [file, page] of html) {
          const next = eachPart(
            page,
            (markup) => transformHtml(markup, file, map, { sourcemap: false }).transformed,
            (style) => rewriteCss(style, file),
            () => {},
          );
          before += page.length;
          after += next.length;
          fs.writeFileSync(file, next);
        }

        // Kept out of the public client dir: handy for debugging a renamed class.
        fs.writeFileSync(new URL('class-map.json', outDir), JSON.stringify(Object.fromEntries(map), null, 2));
        const kept = [...used.keys()].filter((c) => !map.has(c));
        logger.info(
          `tailwindcss-obfuscator renamed ${map.size} classes in ${html.size} HTML and ${css.size} CSS files ` +
            `(${(before / 1024).toFixed(1)} KB → ${(after / 1024).toFixed(1)} KB). Kept ${kept.length}: ${kept.slice(0, 12).join(' ')}${kept.length > 12 ? ' …' : ''}`,
        );
      },
    },
  };
}
