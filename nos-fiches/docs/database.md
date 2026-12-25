# What the parents save

Status (2026-12-25): notes, stars, "reproduite" counts, store aisles, shopping list and gallery preferences are in one SQLite file on the computer that runs the app. Recipes and photos stay static (`public/data.json`, `public/img/`). The app is also online, with its own database.

## How it works today

| Part | Role |
|---|---|
| `scripts/database.mjs` | Opens `~/nos-fiches-donnees/nos-fiches.db` (`NOS_FICHES_DATA_DIR` for another folder), reads and writes it, makes one copy per day in `sauvegardes/` and keeps the last 30. |
| `scripts/local-api.mjs` | Answers `POST /api/load-data` and `POST /api/save-data`, in `npm run dev` and `npm run preview`. Only accepts requests from the app itself. |
| `src/core/saved/SavedDataStore.ts` | Loads everything at startup, shows changes at once and sends them in the background. Changes wait in the browser until the database has them. |
| `src/core/saved/browserData.ts` | Takes over what earlier versions kept in localStorage. Reads the old keys, never deletes them. |
| `src/composables/useSavedData.ts` | `useSavedSetting(name, fallback)`, `useSavedRecord(name)` and the notes, for the other composables. |

Everything saved today goes to `settings (name, setting)`, where `setting` is JSON: `{ value, updatedAt }`. What two people may change at the same time is saved in small pieces, `null` once removed, so neither erases the other's change:

- Notes, one row per field: `note/<recipe>/stars`, `note/<recipe>/comment`…
- `cart`, `cartServings`, `checked`, `ingredientAdjustments`, `store-mapping` and `ingredient-custom-types`, one row per key: `checked/<line>`, `store-mapping/<product>`. Loading an aisles file writes the whole map under `store-mapping`, which keeps the order of the file.
- `seasonIndex` and `gallery-sort-criteria`, whole.

Whole values written by earlier versions are still read, then the small pieces on top: the `notes (recipe_id, note)` table (on the computer only) and the names above without a key.

- The app waits for this data before showing anything, and stops with a message if it cannot be read: an empty app would look like lost notes.
- `save-data` saves the notes and settings it is given and leaves the others alone. A change older than what is stored (`updatedAt`) is ignored.
- Other tabs pick up changes at once, another browser when it gets the focus.

## Online version

In `../en-ligne/` (Cloudflare Worker and D1), deployed on 2026-12-25. Only François deploys, following `en-ligne/README.md`. It serves `dist/` and answers the same two routes, with three differences:

- **Sign-in.** Google, or an address and a password, chosen with "Créer un compte" (once per invited address) or through a personal link. The page stretches the password before sending it (`src/core/password.ts`). Only invited addresses. Without a session the routes answer 401 and the app shows `SignInView`.
- **Spaces.** Every row belongs to a space, and an account opens one space. Accounts with the same space share everything in it.
- **Several devices.** The app asks every 10 seconds whether the version of its space changed.

On the computer, the recipe import and "Portage App" write files in the project. Online, imported recipes go to the `recipes` table, one set per space, and are added to `data.json` when the app starts (`src/core/onlineRecipes.ts`). Both imports read the page with `scripts/imported-recipe.mjs`.

## Constraints to keep

- Never show a health score or number; the heart badge and swaps only (see CLAUDE.md).
- Notes are personal data: EU region, no analytics on their content, `noindex` stays in `index.html`. The file and its copies never go into the repository, which is public.
