#!/usr/bin/env node

/**
 * ==============================================================================
 * Agency Section Scaffolder (CLI)
 * ==============================================================================
 * Usage:
 *   npm run make:section <name>
 *   node scripts/make-section.mjs team
 *   node scripts/make-section.mjs faq
 *   node scripts/make-section.mjs logoCloud
 * ==============================================================================
 */

import fs from 'node:fs';
import path from 'node:path';

const rawArg = process.argv[2];

if (!rawArg) {
  console.log(`
\x1b[33mAgency Section Scaffolder\x1b[0m
Usage:
  npm run make:section <name>

Examples:
  npm run make:section faq
  npm run make:section team
  npm run make:section logoCloud
  npm run make:section timeline
`);
  process.exit(1);
}

// Convert input to standardized formats
// e.g. "logo-cloud" or "logoCloud" or "LogoCloud" -> base = "logoCloud", Pascal = "LogoCloud", kebab = "logo-cloud"
const cleanName = rawArg.replace(/[^a-zA-Z0-9_-]/g, '');
const words = cleanName.split(/[-_]+|(?=[A-Z])/).map((w) => w.toLowerCase()).filter(Boolean);

const camelName = words.map((w, i) => (i === 0 ? w : w[0].toUpperCase() + w.slice(1))).join('');
const pascalName = words.map((w) => w[0].toUpperCase() + w.slice(1)).join('');
const humanLabel = words.map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
const componentFileName = `${pascalName}Section.astro`;
const componentPath = path.resolve(process.cwd(), 'src/components/sections', componentFileName);

if (fs.existsSync(componentPath)) {
  console.error(`\x1b[31mError: Section component already exists at ${componentPath}\x1b[0m`);
  process.exit(1);
}

// Generate boilerplate Astro component
const componentTemplate = `---
/** ${humanLabel}: beschrijf in één regel waarvoor dit onderdeel is. */
import Heading from '../atoms/Heading.astro';
import Section from '../atoms/Section.astro';
import Text from '../atoms/Text.astro';

interface Props {
  kop: string;
  tekst?: string;
}
const { kop, tekst } = Astro.props;
---

<Section>
  <Heading>{kop}</Heading>
  {tekst && <Text class="mt-4 max-w-2xl">{tekst}</Text>}
</Section>
`;

fs.writeFileSync(componentPath, componentTemplate, 'utf8');

console.log(`
\x1b[32m✔ Created component:\x1b[0m src/components/sections/${componentFileName}

\x1b[36mNext steps to complete registration across the agency framework:\x1b[0m

\x1b[1m1. Add block schema to keystatic.config.ts (inside sections: fields.blocks):\x1b[0m
--------------------------------------------------------------------------------
${camelName}: {
  label: '${humanLabel}',
  schema: fields.object({ kop: kop(), tekst: tekst() }),
},

\x1b[1m2. Register in src/components/SectionRenderer.astro:\x1b[0m
--------------------------------------------------------------------------------
import ${pascalName}Section from './sections/${pascalName}Section.astro';

// In the \`sections\` map:
${camelName}: ${pascalName}Section,

\x1b[1m3. Add to src/lib/ai/prompt.ts (SECTION_TYPES + SYSTEM_PAGE_BUILDER_PROMPT, shared by Gemini and Claude):\x1b[0m
--------------------------------------------------------------------------------
- ${camelName}: { "kop": string, "tekst": string }
`);
