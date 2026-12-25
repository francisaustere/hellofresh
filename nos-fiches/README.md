# Nos fiches

The parents' HelloFresh recipe site as a standalone web app: gallery of the recipes they ordered or imported (filters by tag and season, several sort orders), recipe page with a "for the heart" badge and swaps, step-by-step cook mode, merged shopping list grouped by store aisle, and per recipe a note, personal stars ("Note Perso"), frequency stars ("Fréquence") and a "cooked again" counter ("reproduite"). A recipe can be imported from a HelloFresh link while the dev server runs (`scripts/import-recipe.mjs`).

Ported from the artifact "Nos fiches HelloFresh" (`../site-parents/index.html`).

## Stack

Vue 3 (`<script setup lang="ts">`), Vite, TypeScript strict, Tailwind CSS 4, XState 5 (app flow), GSAP (overlay transitions), vue-i18n (all copy in `src/locales/fr.json`), zod (data validation), @vueuse/core. Conventions: the `m-code-style` and `m-vue-style` skills; `eslint.config.js` comes from `m-code-style`.

## Commands

```bash
npm install
npm run dev          # http://localhost:5173
npm run type-check   # vue-tsc, the lint gate
npm run lint
npm run build        # type-check + vite build → dist/
npm run sync-data    # copy ../site-parents/data.json and img/ into public/
```

## Data

`public/data.json` and `public/img/` are generated, never edited by hand (the recipe import adds to them). To refresh them after new deliveries, run the chain in the parent folder (`../scripts/prefetch.mjs`, `build-data.mjs`, `build-parents.mjs`), then `npm run sync-data`. `build-parents.mjs` rebuilds everything from scratch and drops imported recipes: put them back afterwards (see `../HANDOFF.md`).

What the parents save (notes, store aisles, shopping list, gallery preferences) is in one SQLite file outside the project, `~/nos-fiches-donnees/nos-fiches.db`, written by the program that runs the app (Node's built-in `node:sqlite`, Node 22.13 or later). Set `NOS_FICHES_DATA_DIR` to use another folder. See [docs/database.md](docs/database.md).

## Layout

```
src/
  App.vue, main.ts, main.css, i18n.ts
  state/appMachine.ts        flow: loading → signedOut | failed | ready { view: gallery | recipe.reading | recipe.cooking, sheet: closed | open }
  engine/                    pure logic: data schema, search, quantities, shopping list, aisles file, seasons, sorting, frequency stars, RecipeCatalog (related recipes)
  core/saved/                SavedDataStore (loads and saves through the local program), takeover of the old browser data
  core/notes/                what a note holds, JSON backup
  core/server.ts             requests to the program behind the app (scripts/local-api.mjs, or ../en-ligne/ online)
  core/account.ts            sign-in and sign-out, online only
  core/projectTools.ts       recipe import and data copy (`npm run dev` only)
  core/onlineRecipes.ts      recipe import online, one set of recipes per space
  composables/               useAppActor, useSavedData, useNotes, useBasket, useAisles, useGalleryPreferences, useShoppingText, useSeasonLabel, useHashRoute, useToast, useGSAP
  components/views/          GalleryView, RecipeView, SignInView (online only)
  components/gallery/        recipe card, import form
  components/recipe/         heart panel, note, ingredients, steps, related
  components/overlays/       CookMode, ShoppingSheet and its dialogs (store settings, export, missing aisle)
  components/ui/             small shared widgets
  utils/file.utils.ts        read, save, download and share files
```

URLs: `#r-<recipe id>` opens a recipe, so links can be shared and the back button works.

## Deploy

The online version is in `../en-ligne/` (Cloudflare, Google sign-in): see its README. The built app (`dist/`) needs something that answers `/api/load-data` and `/api/save-data`; `npm run preview` does on this computer. `index.html` carries `noindex`; keep the URL private.
