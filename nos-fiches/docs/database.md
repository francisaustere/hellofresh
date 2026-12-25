# What the parents save

Status (2026-12-25): notes, stars, "reproduite" counts, store aisles, shopping list and gallery preferences are in one SQLite file on the computer that runs the app. Recipes and photos stay static (`public/data.json`, `public/img/`). The app is not online.

## How it works today

| Part | Role |
|---|---|
| `scripts/database.mjs` | Opens `~/nos-fiches-donnees/nos-fiches.db` (`NOS_FICHES_DATA_DIR` for another folder), reads and writes it, makes one copy per day in `sauvegardes/` and keeps the last 30. |
| `scripts/local-api.mjs` | Answers `POST /api/load-data` and `POST /api/save-data`, in `npm run dev` and `npm run preview`. Only accepts requests from the app itself. |
| `src/core/saved/SavedDataStore.ts` | Loads everything at startup, shows changes at once and sends them in the background. Changes wait in the browser until the database has them. |
| `src/core/saved/browserData.ts` | Takes over what earlier versions kept in localStorage. Reads the old keys, never deletes them. |
| `src/composables/useSavedData.ts` | `useSavedSetting(name, fallback)` and the notes, for the other composables. |

Two tables, both holding JSON: `notes (recipe_id, note)`, where `note` is a `RecipeNote`, and `settings (name, setting)`, where `setting` is `{ value, updatedAt }`. The names are the former localStorage keys: `store-mapping`, `ingredient-custom-types`, `cart`, `cartServings`, `checked`, `ingredientAdjustments`, `seasonIndex`, `gallery-sort-criteria`.

- The app waits for this data before showing anything, and stops with a message if it cannot be read: an empty app would look like lost notes.
- `save-data` saves the notes and settings it is given and leaves the others alone. A change older than what is stored (`updatedAt`) is ignored.
- Other tabs pick up changes at once, another browser when it gets the focus.

## Going online later

Only if François asks. The goal would be the same notes on the computer and the phone.

The client does not change: a host has to serve `dist/` and answer the same two routes. Recommended: Cloudflare Pages with a Worker and D1, whose databases are SQLite too, so the two tables can be copied as they are. Check the current prices and limits first. François creates the accounts himself.

What it would add:

1. **Sign-in.** The local version relies on running on the parents' own computer. Online, both routes must refuse anyone else (Cloudflare Access with the parents' e-mail addresses is the simplest).
2. **Two devices at once.** A phone in the kitchen and a computer may change the shopping list at the same time: `cart` and `checked` are saved whole, so one would replace the other. Save them line by line, or decide it is acceptable.
3. **Recipe import and "Portage App"** write files in the project: they stay on the computer.

`supabase/migrations/0001_recipe_notes.sql` is an earlier plan (Postgres, notes only). It is not used. Supabase's free projects pause after about a week without activity.

## Constraints to keep

- Never show a health score or number; the heart badge and swaps only (see CLAUDE.md).
- Notes are personal data: EU region, no analytics on their content, `noindex` stays in `index.html`. The file and its copies never go into the repository, which is public.
