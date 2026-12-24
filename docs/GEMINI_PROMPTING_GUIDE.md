# Gemini AI Prompting & Layout Customization Guide

This project is standardized with **Astro 7**, **Keystatic CMS**, and **Google Gemini AI**.
All page content, section order, and layout styles are stored as structured JSON blocks in `src/content/pages/`. This makes it trivial to prompt Gemini to alter content, switch layouts, reorder section positions, or generate entirely new client landing pages.

---

## 1. Setting Up Your Gemini API Key

Open `.env` in the root of the project:

```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY_HERE"
GEMINI_MODEL="gemini-2.5-flash"
```

1. Get your free API key at [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Paste it in place of `YOUR_GEMINI_API_KEY_HERE`.
3. Verify your connection anytime with:
   ```bash
   npm run ai:status
   ```

---

## 2. Three Ways to Prompt and Edit

### Method A: Terminal CLI Copilot (Fastest)

Run `npm run ai:prompt` with your natural language instruction:

```bash
# Reorder section positions
npm run ai:prompt "Zet de reviews direct na de hero"

# Change copy
npm run ai:prompt "Maak de teksten bij de diensten korter"

# Create a brand new page from scratch
node scripts/ai-assistant.mjs --new="dakkapel" --title="Dakkapel in Tiel" "Een pagina over dakkapellen: opening, projecten en offerte"
```

### Method B: In-Browser Floating AI Copilot

When running `npm run dev`, look at the bottom-right corner of your browser:
1. The **Gemini AI Copilot** floating bar shows whether your key is active.
2. Click any of the preset buttons (*"Reviews hoger"*, *"Aron hoger"*, *"Kortere teksten"*) or type your own custom instruction.
3. Click **Prompt Gemini** (or **Prompt Claude**) — the backend API (`/api/ai/prompt`) updates the Keystatic JSON files and automatically refreshes your browser to show the new layout.

### Method C: Keystatic Visual CMS

Open `http://localhost:4321/keystatic` in your browser:
- **Visual Drag & Drop**: Grab section handles to reorder blocks effortlessly.
- **Form Controls**: Change dropdowns (e.g. switch `split-right` to `centered`), edit text fields, toggle featured badges.
- **Zero Database**: Every change commits directly to your local JSON files.

---

## 3. Supported Section Blocks & Layout Options

Every page is composed of blocks in `sections: [...]`. Gemini knows this schema and can manipulate any of these:

| Section | Identifier | Fields |
|---|---|---|
| **Opening** | `hero` | `titel`, `tekst`, `project` |
| **Projects** | `projecten` | `kop`, `tekst`, `aantal` |
| **Google reviews** | `reviews` | `kop` |
| **Services** | `diensten` | `kop`, `tekst`, `items: [{ soort, titel, tekst }]` |
| **About** | `over` | `kop`, `tekst`, `foto`, `fotoTekst`, `citaat`, `citaatVan` |
| **Quote and contact** | `offerte` | `kop`, `tekst` |
| **Text** | `tekst` | `kop`, `tekst` |

Projects and reviews are not page content. The owner edits those at `/beheer` ([`BEHEER.md`](BEHEER.md)).

---

## 4. Example Prompts You Can Copy & Paste

- *"Zet de reviews boven de projecten."*
- *"Maak de teksten bij de diensten korter."*
- *"Voeg na 'over' een tekstblok toe met de volgende tekst: …"*

---

## 5. File Architecture

```
astro-keystatic/
├── .env                         <-- Put your GEMINI_API_KEY here
├── .env.example                 <-- Committed placeholder reference
├── keystatic.config.ts          <-- Keystatic schema (collections & singletons)
├── scripts/
│   └── ai-assistant.mjs         <-- CLI tool for prompting the AI Copilot
├── src/
│   ├── components/
│   │   ├── AiAssistantBar.astro <-- Floating in-browser prompt widget
│   │   ├── Header.astro         <-- Navigation with Keystatic quick-link
│   │   ├── Footer.astro
│   │   ├── SectionRenderer.astro<-- Dynamic block renderer
│   │   └── sections/            <-- Individual section components
│   │       └── …Section.astro
│   ├── content/
│   │   ├── pages/               <-- Structured JSON page content
│   │   │   └── home.json
│   │   └── settings/            <-- Company details, reviews, redirects
│   │       ├── reviews.json
│   │       └── site.json
│   ├── lib/
│   │   ├── ai/                  <-- Provider layer (gemini.ts, claude.ts) + shared prompt.ts
│   │   └── keystatic.ts         <-- Type-safe Keystatic reader helpers
│   └── pages/
│       ├── index.astro          <-- Renders home page blocks
│       ├── [...slug].astro      <-- Dynamic pages
│       ├── 404.astro
│       └── api/
│           └── gemini/
│               └── prompt.ts    <-- API route for AI modifications
├── docs/                       <-- All long-form docs (index: docs/README.md)
├── AGENTS.md                   <-- AI agent rules
└── README.md
```
