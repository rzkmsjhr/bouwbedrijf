# Design Standard

The design rules for the website of Bouwbedrijf A.W. Verberg. The tokens are defined in `src/styles/global.css` (`@theme`), and the components that apply them live in `src/components/`. If this document and the code disagree, fix one of them so they match again.

---

## Direction

Dial: ENERGY 2 / RHYTHM 3 / MOTION 2

**The page is the logo at full size.** The logo is a gold line that runs in from the left, draws a house, and carries on under the company name. The site uses that line as its structure:

| Choice | Reason |
|---|---|
| Opening: the house from the logo with a real project inside it, the line running off both edges of the screen | The visitor sees who it is and the quality of the work in one image |
| One roof angle everywhere (39.7°, 0.83 in CSS): opening, photo of Aron, house drawing | It is the angle in the logo |
| Gold is for the line, the quote button and the contact panel | One accent, at the place where the visitor acts |
| Straight corners, no shadows, no rounded cards | The logo has mitred corners. Boards and tiles do too |
| Archivo, one family: narrow and heavy for headings, normal width for text | The width axis matches the narrow heavy letters of "A.W. VERBERG" |
| Photo wall with rows of equal height, before and after side by side | Phone photos come in every shape. This works for one project and for sixty |
| Drawing of a house next to the services | Homeowners think in parts of their house, not in names of trades |
| The line is drawn once on load, nothing moves on a loop | Motion explains the drawing and then stops |

Only real photos of the company's own work. Never stock photos, generated images, or the "Badkamerrenovatie" post that Facebook labels as AI content.

---

## 1. Principles

1. **Tokens only.** Every color and font comes from a token. The default Tailwind palette is switched off, so `bg-slate-900` or `text-indigo-600` generate no CSS.
2. **Compose, don't restyle.** Sections are assembled from atoms and molecules. If a section needs a button or heading style that doesn't exist yet, add a variant to the atom. Don't hand-write the classes in the section.
3. **Semantics before looks.** Heading level (`as`) and visual size (`size`) are separate props. Pick the level from the document outline and the size from the design.
4. **Concrete over generic.** Real copy, real contrast, deliberate whitespace. No lorem ipsum or placeholder buzzwords in shipped content.

---

## 2. Tokens

### Color

| Scale | Utility prefix | Default | Use for |
|---|---|---|---|
| Neutral | `neutral-50` to `neutral-950` | Grey around the logo letters (`#393939` = 800) | Text, surfaces, borders, dark panels |
| Brand | `brand-50` to `brand-950` | Gold around the logo line (`#F4D263` = 300) | The line, primary button, contact panel, underlines |
| Success | `success-*` | Tailwind emerald | Status dots, positive states |
| Warning | `warning-*` | Tailwind amber | Warnings, "action needed" notices |
| Danger | `danger-*` | Tailwind rose | Errors, destructive states |
| Base | `white`, `black` | | Pure surfaces |

`transparent` and `current` always work.

**Roles.** Use these shades by default so pages stay consistent:

| Role | Light surface | Dark surface (`neutral-900`) |
|---|---|---|
| Heading text | `neutral-900` | `white` |
| Body text | `neutral-600` (muted) / `neutral-700` | `neutral-300` / `neutral-400` |
| Subtle text, labels | `neutral-600` | `neutral-400` / `neutral-500` |
| Surface | `white`, `neutral-100`, `brand-300` | `neutral-900`, `neutral-800` |
| Border | `neutral-200`, `neutral-300` | `neutral-600` |
| Accent | `brand-300` as a fill or line, never as text | `brand-300`, also as text |

**Re-theming a client project.** Replace the `--color-brand-*` values in `global.css` with the client's brand scale (generate 50–950 from the main brand color). Change `--color-neutral-*` only if the brand calls for a warmer or cooler grey. Components need no edits.

**Contrast.** Body text has to reach WCAG AA (4.5:1). On white and `neutral-100`, `neutral-500` is the lightest shade allowed for text. Gold text on a light surface fails until `brand-700`, so use gold as a fill, line or underline there.

### Typography

| Token | Value | Use |
|---|---|---|
| `font-sans` | Archivo Variable → system UI | Everything (set on `<body>`) |
| `font-mono` | System mono | The Copilot bar only |

The font is self-hosted (`@fontsource-variable/archivo`), imported in `global.css` and preloaded in `src/layouts/Layout.astro`. Headings use the `kop` utility: width 80%, weight 780. To change the font, update the import, the preload and the token.

### Type scale

The `Heading` atom (`src/components/atoms/Heading.astro`) provides these sizes:

| `size` | Range | Typical use |
|---|---|---|
| `display` | 40 to 76px | H1 of the opening |
| `xl` | 34 to 60px | Section H2 (default) |
| `lg` | 28 to 40px | Smaller section H2, H1 in `/beheer` |
| `md` | 24px | Sub-heading |
| `sm` | 20px | Small sub-heading |

The `Text` atom provides body sizes: `lead` (18 to 20px, intro), `body` (18px), `sm` (16px), and `xs` (14px). Nothing on the public site is smaller than 16px. Its tones are `muted` (default, `neutral-600`), `default`, `subtle`, `inverse`, and `inverse-muted`.

### Spacing, layout, shape

| Thing | Standard |
|---|---|
| Page width | `Container`: 86rem (page) · `max-w-5xl` (wide) · `max-w-3xl` (prose) |
| Gutters | `px-4 sm:px-8 lg:px-10`, from `Container` only |
| Section rhythm | `Section`: `md` · `lg` (default) · `xl` |
| Radius | None |
| Shadow | None. Photos and colour separate the sections |
| Tap target | At least 44px (`min-h-11`), main buttons 56px |

### Breakpoints

These are Tailwind's defaults: `sm` 640px · `md` 768px · `lg` 1024px · `xl` 1280px. Design mobile-first. Grids collapse to one column below `md` (or `sm` for stats).

---

## 3. Component architecture (atomic design)

```
src/components/
├── atoms/        Single-purpose primitives. No data fetching, no other components except atoms.
├── molecules/    Small combinations of atoms with one job (a card, a section header, a CTA pair).
├── organisms/    Site chrome built from molecules and atoms (Header, Footer, AiAssistantBar).
├── sections/     Page-level CMS blocks rendered by SectionRenderer. Built from all of the above.
└── SectionRenderer.astro   Maps Keystatic block discriminants to sections.
```

**Import direction.** A level may only import from levels below it:
`atoms ← molecules ← organisms / sections ← layouts / pages`. An atom never imports a molecule, and a molecule never imports a section.

**What goes where:**

| If it… | It is a… |
|---|---|
| Renders one HTML element with variants (button, heading, badge, dot) | Atom |
| Groups 2+ atoms into a reusable unit with its own props (card, stat, section header) | Molecule |
| Is site chrome that appears on every page or fetches site-wide data | Organism |
| Is a Keystatic block a page is built from | Section |

### Inventory

| Atom | Purpose |
|---|---|
| `Button` | Link with `href`, otherwise a `<button>`. Variants: `primary` (gold), `secondary`, `dark`, `inverse`, `link`. Sizes: `sm`, `md`. `block` gives full width. |
| `Heading` | `as` (any element, default `h2`) × `size` (see type scale) × `tone` (`default`, `inverse`, `inherit`). |
| `Text` | Body copy. `as` (any element, default `p`) × `size` × `tone`. |
| `Foto` | Photo from the content with the right size per screen. `prioriteit` only for the large photo at the top of a page. |
| `Sterren` | Five stars, decorative. The score is always next to it as text. |
| `Container` | Width plus gutters. |
| `Section` | Section shell: tone (`default`, `muted`, `inverse`, `goud`), spacing, container. |
| `Prose`, `StatusDot`, `JsonLd` | From the starter. |

| Molecule | Purpose |
|---|---|
| `ProjectKaart` | One project in the photo wall. Shows before and after side by side when both exist. |
| `GoogleCijfer` | Score, stars and number of reviews, linked to Google. |
| `Veld` | Label, help text, form control (slot) and error message. The control gets the `invoer` class. |

Organisms: `Header`, `Footer`, `BelBalk` (call and quote buttons at the bottom on phones), `BeheerKop`, `BeheerStand` (tells the owner whether a change is on the site yet), `ProjectFormulier`, `AiAssistantBar`, `SeoHead`, `Analytics`.

Sections: `Hero`, `Projecten`, `Reviews`, `Diensten`, `Over`, `Offerte`, `Tekst`.

### Typography: `Heading`, `Text`

There's no single MUI-style `Typography` component on purpose. Picking `Heading` says "this is a heading", and its level is always explicit. Both atoms are polymorphic, so look and element are independent:

| You want | Write |
|---|---|
| An H2 that looks smaller | `<Heading as="h2" size="lg">` |
| H2 styling on something that isn't a heading (a metric, a price) | `<Heading as="span" size="xl">` or `as="p"` |
| Body styling on another element | `<Text as="li">`, `<Text as="time" datetime="…">`, `<Text as="a" href="…">`, `<Text as="label" for="…">` |
| The styling on an element you render yourself | `class={headingVariants({ size: 'xl' })}` or `textVariants(…)`, both exported from the atoms |

`as` accepts any HTML element, and the element's own attributes are typed and passed through (`href` on `as="time"` is a type error).

### Variants (`cva`) and class merging (`cn`)

Variants are defined with [`cva`](https://cva.style) and classes are joined with `cn()`, both from `src/lib/cn.ts`:

```astro
---
import { cn, cva, type VariantProps } from '../../lib/cn';

export const badgeVariants = cva('inline-flex items-center', {
  variants: { variant: { tag: '…', brand: '…' } },
  defaultVariants: { variant: 'tag' },
});

interface Props extends VariantProps<typeof badgeVariants> { class?: string }
const { variant, class: className } = Astro.props;
---
<span class={cn(badgeVariants({ variant }), className)}><slot /></span>
```

- One `cva()` per component, exported as `<name>Variants`, so the variant names double as the prop types. Use `compoundVariants` when a class depends on two props (a hover style only on interactive cards, a ring color per tone).
- Astro hoists `export` statements out of the frontmatter. Anything an exported `cva()` refers to must be exported too, or the build fails with "x is not defined".
- `cn()` runs [tailwind-merge](https://github.com/dcastil/tailwind-merge), so of two conflicting utilities the later one wins: `cn('px-6 bg-neutral-900', 'px-4')` gives `bg-neutral-900 px-4`.

### Class overrides

Atoms and molecules accept a `class` prop, merged last with `cn()`, so a conflicting class in it wins over the variant. Still use it for **layout only**: margin, width, grid placement, order, and responsive size bumps such as `sm:text-xl`. If you find yourself overriding a background, padding, or radius, add a variant or prop instead.

---

## 4. Heading rules (SEO and accessibility)

1. **Exactly one `<h1>` per page.** On CMS pages it comes from the first hero section. Pages without a hero need their own H1.
2. **No skipped levels.** H1 → H2 (section) → H3 (card). Never jump to H4.
3. **Chrome is not content.** Header, footer, newsletter, and widget titles are **not** headings. Use `<p>` so they stay out of the outline.
4. **No kicker above a heading.** The heading says it.
5. **Don't repeat the H1 as an H2** directly below it. Use `Text size="lead"` for an intro under the H1.
6. **The review score** (`5,0`) is a `<p>`, not a heading.

---

## 5. Accessibility

- Decorative elements (stars, the house drawing) are `aria-hidden="true"`.
- Landmarks: `<header>`, `<nav aria-label="…">`, `<main>`, `<footer>`. Each `<nav>` gets a distinct label.
- Reviews use `<figure>` / `<blockquote>` / `<figcaption>`. Key and value lists use `<dl>`.
- Interactive elements are real `<a href>` or `<button>`. Never a clickable `<div>`.
- Every color pair meets WCAG AA. Check new tokens before shipping.
- Focus styles are never removed. If a component needs a custom focus style, keep the dark ring with the white edge from `global.css`: it shows on white, gold and dark grey.

---

## 6. Do and don't

| Do | Don't |
|---|---|
| `<Button href="/#offerte">Offerte aanvragen</Button>` | `<a class="px-6 py-3.5 bg-neutral-900 …">` in a section |
| `<Heading as="h2" size="lg">` for a smaller H2 | `<h3>` because "it looks the right size" |
| `text-neutral-700` | `text-slate-700` (generates nothing) |
| `<p class="…">Newsletter</p>` in the footer | `<h3>Newsletter</h3>` in the footer |
| Real client copy in `src/content/pages/*.json` | Lorem ipsum or buzzword filler |

---

## 7. Class names in production

Production builds rename Tailwind classes to short names (`md:grid-cols-3` → a random 4-character name like `k3vz`) with [`tailwindcss-obfuscator`](https://github.com/josedacosta/tailwindcss-obfuscator), run on the finished HTML and CSS by `src/integrations/obfuscate-classes.ts`. Its options (`prefix`, `randomLength`, `content`, `exclude`) are set in `astro.config.mjs`. Classes matching `exclude` (`prose*`, `not-prose`, `note-content`, `cky-*`) keep their names. Pages render first, so `cn()` always merges real class names. Dev keeps the real names, and so do staging builds with the Copilot on. What this means for your code:

- Don't target Tailwind classes from CSS files or `querySelector`. Use an `id`, a `data-*` attribute, or a semantic class that Tailwind doesn't style.
- Classes that appear in a script (e.g. `el.classList.add('hidden')`) are detected and kept automatically.
- `/beheer` renders on request in production, so every class in its source files, or in a component it imports, is kept too.
- To debug a renamed class, look it up in `dist/class-map.json`, or build with `OBFUSCATE_CLASSES=false`.

---

## 8. Checklist for a new section

1. `npm run make:section <name>` (the template already uses `Section`, `Heading`, and `Text`).
2. Register it in `keystatic.config.ts`, `SectionRenderer.astro`, and `src/lib/ai/prompt.ts` (see `AGENTS.md`).
3. Use only token colors and existing atom and molecule variants, or add a variant there first.
4. Use H2 for the section title and H3 for item titles. No H1 unless it's a hero.
5. `npm run build`, then check the page at 375px, 768px, and 1280px widths.
