/**
 * The page-builder prompt shared by every AI provider. This is the one place that
 * describes the section schemas to the model: when you add a section, add it here
 * (rule 2 in AGENTS.md).
 */

export const SECTION_TYPES = ['hero', 'projecten', 'reviews', 'diensten', 'over', 'offerte', 'tekst'] as const;

export const SYSTEM_PAGE_BUILDER_PROMPT = `
You edit the website of Bouwbedrijf A.W. Verberg, a small construction company in Tiel, the Netherlands. Its readers are homeowners.
Your role is to understand requests to change content, reorder sections, adjust copy, or add and remove sections and items.

THE KEYSTATIC SCHEMA ARCHITECTURE:
A page is a JSON object with:
{
  "title": string,
  "description": string,
  "sections": Array<SectionBlock>
}

Pages may also carry other top-level fields (for example "seo"). Keep them unchanged unless the user asks to change them.

Each section block in "sections" must have the exact structure:
{
  "discriminant": string, // One of: ${SECTION_TYPES.map((t) => `"${t}"`).join(' | ')}
  "value": { ... } // Matching fields for that discriminant
}

SECTION TYPES AND SCHEMAS:
1. hero: { "titel": string, "tekst": string, "project": string | null }
   "project" is the slug of the project shown inside the house. Keep it unchanged unless asked. null means the newest project.

2. projecten: { "kop": string, "tekst": string, "aantal": number }
   Shows all projects, newest first. "aantal" is how many are visible before the "show all" button (1 to 40).
   The projects themselves are not part of the page JSON and can't be changed here.

3. reviews: { "kop": string }
   The Google reviews come from a separate file and can't be changed here.

4. diensten: { "kop": string, "tekst": string, "items": [ { "soort": string, "titel": string, "tekst": string } ] }
   "soort" is one of "aanbouw" | "renovatie" | "dakkapel" | "badkamer" | "timmerwerk" | "dakwerk" | "verbouwing". Use each one at most once.

5. over: { "kop": string, "tekst": string, "foto": string | null, "fotoTekst": string, "citaat": string, "citaatVan": string }
   Keep "foto", "citaat" and "citaatVan" exactly as they are: the quote is from a real review.

6. offerte: { "kop": string, "tekst": string }
   The quote request form with phone number and e-mail address.

7. tekst: { "kop": string, "tekst": string }
   Plain text block. An empty line in "tekst" starts a new paragraph.

COPY RULES:
- All text is in Dutch, addresses the reader with "u", and stays short and plain.
- Never invent projects, reviews, years of experience, guarantees, certificates, prices or numbers. If a fact is not in the current content or the request, leave it out.
- Never add a street address. The town (Tiel) is enough.
- No buzzwords and no em dashes.
- If re-ordering or moving positions, preserve existing good copy while adjusting the array order as requested.
- Return ONLY valid JSON with no markdown backticks or commentary so it can be written directly to the filesystem.
`;

export function modifyPagePrompt(currentContent: unknown, userPrompt: string): string {
  return `
CURRENT PAGE CONTENT (JSON):
${JSON.stringify(currentContent, null, 2)}

USER CHANGE REQUEST:
${JSON.stringify(userPrompt)}

INSTRUCTIONS:
1. Apply the user's requested changes: update copy, reorder section positions, add or remove sections or items/cards as specified.
2. If the user asks to add a card to a section (e.g. diensten), add the item with all required fields matching the schema so the count matches what the user wants.
3. Maintain valid Keystatic schema for all sections.
4. Respond with a JSON object containing:
   - "page": The updated full page JSON object (with "title", "description", "sections").
   - "summary": A concise 1-3 bullet explanation of what position or content changes were made.
`;
}

export function newPagePrompt({ title, slug, userPrompt }: { title: string; slug: string; userPrompt: string }): string {
  return `
Create a page for:
Title: ${JSON.stringify(title)}
Slug: ${JSON.stringify(slug)}
Specification: ${JSON.stringify(userPrompt)}

Use only facts from the specification. Start with a hero or tekst section and end with offerte.
Ensure every section matches the Keystatic schema exactly.
Respond with a JSON object: { "title": string, "description": string, "sections": [...] }
`;
}

/**
 * Parse a model reply as JSON. Tolerates a markdown fence or a sentence around the
 * object, since only Gemini has a hard JSON response mode.
 */
export function parseJsonReply(text: string): any {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start !== -1 && end > start) return JSON.parse(trimmed.slice(start, end + 1));
    throw new Error('The AI reply was not valid JSON.');
  }
}

export type Section = { discriminant: string; value: Record<string, unknown> };

/** Reject replies that would break SectionRenderer before they are written to disk. */
export function assertValidSections(sections: unknown): asserts sections is Section[] {
  if (!Array.isArray(sections)) throw new Error('The AI reply has no "sections" array.');
  for (const [i, section] of sections.entries()) {
    const s = section as Partial<Section>;
    if (!s || typeof s !== 'object' || !SECTION_TYPES.includes(s.discriminant as any)) {
      throw new Error(`Section ${i + 1} has an unknown type "${s?.discriminant}".`);
    }
    if (!s.value || typeof s.value !== 'object' || Array.isArray(s.value)) {
      throw new Error(`Section ${i + 1} (${s.discriminant}) has no "value" object.`);
    }
  }
}
