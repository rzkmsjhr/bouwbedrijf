# Starting From Scratch (Blank Project Guide)

This repository is designed as your agency's **standardized engine**:
- **Astro 7** (fast edge/static frontend)
- **Keystatic CMS** (Git-backed admin without database overhead)
- **Tailwind CSS v4** (utility styling)

The current demo is styled for a digital agency. When you have a **new client with a completely different business model** (e.g., a dental clinic, real estate portal, restaurant menu, or SaaS product), use this guide to strip the demo and build a clean, custom project from scratch.

---

## 1. The Keep vs. Wipe Cheat Sheet

When starting a new client project, here is what to keep (the engine) and what to replace (the canvas):

| File / Folder | Action | Why |
|---|---|---|
| `astro.config.mjs` | **KEEP** | Contains the core plumbing: Node adapter, Keystatic integration, React, Tailwind v4. |
| `.env` & `.env.example` | **KEEP** | Environment settings. |
| `src/lib/keystatic.ts` | **KEEP (or tweak)** | Provides type-safe reader helpers to fetch CMS content. |
| `src/styles/global.css` | **KEEP** | Tailwind CSS v4 setup and base typography styles. |
| `src/layouts/Layout.astro` | **KEEP** | Base HTML layout (`<head>`, meta tags, fonts, slot). |
| **`keystatic.config.ts`** | **CUSTOMIZE** | **Replace agency blocks with your client's data structure** (e.g. `properties`, `menuItems`, `treatments`). |
| **`src/content/pages/`** | **DELETE / WIPE** | Remove `home.json` so Keystatic creates fresh data for your client. |
| **`src/components/sections/`** | **DELETE / REPLACE** | Remove agency components (`HeroSection`, `PricingSection`, etc.) and create components for your client. |
| **`src/components/SectionRenderer.astro`** | **UPDATE** | Map the client's section blocks to your new components. |
| **`src/pages/index.astro`** | **REBUILD** | Render the client's new data. |

---

## 2. Quick Reset via Command (Optional)

If you prefer a one-command automated reset, you can run:

```bash
npm run reset:blank
```

This clears the agency demo data and components, leaving you with:
- A minimal `keystatic.config.ts` with a clean Page Builder.
- A blank `home.json` ready for content.
- A clean `src/pages/index.astro` and blank canvas layout.

---

## 3. The 3-Step Manual Workflow (From Blank to Launch)

### Step 1: Model your client's data in `keystatic.config.ts`

Define what content this client manages in the CMS.

#### Example A: Dental Clinic
```ts
// keystatic.config.ts
import { config, fields, collection } from '@keystatic/core';

export default config({
  storage: { kind: 'local' },
  collections: {
    treatments: collection({
      label: 'Treatments',
      slugField: 'name',
      path: 'src/content/treatments/*',
      format: { data: 'json' },
      schema: {
        name: fields.text({ label: 'Treatment Name' }),
        price: fields.text({ label: 'Starting Price' }),
        duration: fields.text({ label: 'Duration (e.g. 45 mins)' }),
        description: fields.text({ label: 'Overview', multiline: true }),
      },
    }),
    doctors: collection({
      label: 'Dentists',
      slugField: 'name',
      path: 'src/content/doctors/*',
      format: { data: 'json' },
      schema: {
        name: fields.text({ label: 'Dentist Name' }),
        title: fields.text({ label: 'Role / Specialization' }),
        bio: fields.text({ label: 'Short Bio', multiline: true }),
      },
    }),
  },
});
```

#### Example B: Restaurant & Bar
```ts
// keystatic.config.ts
collections: {
  menuItems: collection({
    label: 'Menu Items',
    slugField: 'dishName',
    path: 'src/content/menu/*',
    format: { data: 'json' },
    schema: {
      dishName: fields.text({ label: 'Dish Name' }),
      category: fields.select({
        label: 'Category',
        options: [
          { label: 'Starters', value: 'starters' },
          { label: 'Mains', value: 'mains' },
          { label: 'Desserts', value: 'desserts' },
          { label: 'Cocktails', value: 'cocktails' },
        ],
        defaultValue: 'mains',
      }),
      price: fields.text({ label: 'Price (e.g. $24)' }),
      ingredients: fields.text({ label: 'Ingredients', multiline: true }),
      isVegetarian: fields.checkbox({ label: 'Vegetarian' }),
    },
  }),
}
```

Once you save `keystatic.config.ts`, **open `http://localhost:4321/keystatic`** — the visual admin UI is instantly available for those new collections with zero backend code.

---

### Step 2: Build the frontend components in `src/components/`

Create Astro components to render the data in the client's style. Follow `DESIGN.md`: put reusable pieces in `atoms/` or `molecules/`, use token colors only (`neutral-*`, `brand-*`, …), and re-theme by changing the tokens in `src/styles/global.css`.

Example for the Dental Clinic (`src/components/molecules/TreatmentCard.astro`):
```astro
---
interface Props {
  name: string;
  price: string;
  duration: string;
  description: string;
}
const { name, price, duration, description } = Astro.props;
---
<div class="p-6 rounded-xl border border-neutral-200 bg-white shadow-xs">
  <div class="flex justify-between items-start mb-2">
    <h3 class="font-bold text-lg text-neutral-900">{name}</h3>
    <span class="font-mono text-sm font-semibold text-success-600">{price}</span>
  </div>
  <p class="text-xs text-neutral-500 mb-3">Duration: {duration}</p>
  <p class="text-sm text-neutral-600 leading-relaxed">{description}</p>
</div>
```

---

### Step 3: Fetch and render in `src/pages/index.astro`

Use the pre-configured Keystatic reader to query the content:

```astro
---
// src/pages/index.astro
import Layout from '../layouts/Layout.astro';
import TreatmentCard from '../components/molecules/TreatmentCard.astro';
import { reader } from '../lib/keystatic';

const treatments = await reader.collections.treatments.all();
---

<Layout title="Smile Dental Care">
  <main class="max-w-6xl mx-auto px-4 py-16">
    <h1 class="text-4xl font-extrabold text-neutral-900 mb-8">Our Treatments</h1>
    <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
      {treatments.map((t) => (
        <TreatmentCard {...t.entry} />
      ))}
    </div>
  </main>
</Layout>
```

---

## 4. How to Prompt AI to Rebuild a New Project from Scratch

Instead of writing schemas by hand, you can give your AI coding agent (Antigravity, Gemini, or Claude) a prompt like this:

### Ready-to-copy Prompt for AI Agents:

```
I am starting a brand-new website for a [CLIENT TYPE, e.g. "Boutique Real Estate Agency in Bali"].
We use Astro 7 with Keystatic CMS (local Git JSON storage) and Tailwind CSS v4.

Please do the following:
1. Update `keystatic.config.ts` with collections tailored for this client:
   - [Collection 1: e.g. Properties with title, price, bedrooms, bathrooms, location, gallery, isFeatured]
   - [Collection 2: e.g. Agents with name, phone, email, bio]
   - [Singleton: e.g. Agency Info with phone, office address, opening hours]
2. Create sample starter JSON files under `src/content/` with realistic content.
3. Build responsive Astro components in `src/components/` with clean Tailwind styling.
4. Update `src/pages/index.astro` to query the Keystatic reader and display the content.
```

---

## 5. Summary Checklist for a New Client Project

- [ ] Clone or copy this repository to the client's repo folder.
- [ ] Define the client's collections in `keystatic.config.ts`.
- [ ] Build their custom UI components in `src/components/`.
- [ ] Assemble their pages in `src/pages/`.
- [ ] Run `npm run build` to verify the bundle.
- [ ] Deploy to Vercel, Netlify, Cloudflare, or Node server.
