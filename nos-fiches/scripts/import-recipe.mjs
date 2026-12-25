// Adds one HelloFresh recipe to site-parents/, then copies the data into the app.
// Used by the "Importer une recette" field, or from a terminal:
//   node scripts/import-recipe.mjs <link or saved .html page> [...]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { heartReview } from "../../scripts/heart.mjs";
import { readPage, readRecipe } from "../../scripts/hellofresh.mjs";
import { syncData } from "./sync-data.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dataPath = resolve(root, "../site-parents/data.json");
const imagesDir = resolve(root, "../site-parents/img");

const RECIPE_HOSTS = new Set(["www.hellofresh.fr", "hellofresh.fr"]);
const PHOTO_BASE = "https://img.hellofresh.com/f_auto,fl_lossy,q_auto,w_1200/hellofresh_s3";
const PHOTO_WIDTH = 800;
const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
  "Accept-Language": "fr-FR,fr;q=0.9",
};

// Messages below are shown as they are to the parents, so they are in French.

function isRecipeUrl(text) {
  if (!URL.canParse(text)) return false;
  const { protocol, hostname, pathname } = new URL(text);
  return protocol === "https:" && RECIPE_HOSTS.has(hostname) && pathname.includes("/recipes/");
}

async function readSource(input) {
  // Windows puts quotes around a path copied from the file explorer
  const source = input.trim().replace(/^"(.*)"$/, "$1");
  if (isRecipeUrl(source)) {
    const response = await fetch(source, { headers: HEADERS });
    if (!response.ok) throw new Error(`HelloFresh a refusé la page (${response.status}). Enregistrez-la depuis le navigateur, puis importez le fichier .html.`);
    return response.text();
  }

  const file = source.startsWith("file://") ? fileURLToPath(source) : resolve(root, source);
  if (!/\.html?$/i.test(file)) throw new Error("il faut un lien de recette hellofresh.fr, ou une page enregistrée en .html.");
  if (!existsSync(file)) throw new Error(`fichier introuvable : ${file}`);
  return readFileSync(file, "utf8");
}

/** Uses the ingredient ids the app has icons for: HelloFresh gives the same product a new id from time to time. */
function reuseIngredientIds(recipe, { recipes, icons }) {
  const hasIcon = (id) => icons.index[id] !== undefined;
  const known = new Map(recipes.flatMap((other) => other.ingredients)
    .filter(({ id }) => hasIcon(id))
    .map(({ id, name }) => [name.toLowerCase(), id]));

  const taken = new Set(recipe.ingredients.map(({ id }) => id));
  const newIds = new Map();
  for (const { id, name } of recipe.ingredients) {
    const knownId = known.get(name.toLowerCase());
    if (hasIcon(id) || !knownId || taken.has(knownId)) continue;
    taken.add(knownId);
    newIds.set(id, knownId);
  }

  const idOf = (id) => newIds.get(id) ?? id;
  return {
    ...recipe,
    ingredients: recipe.ingredients.map((ingredient) => ({ ...ingredient, id: idOf(ingredient.id) })),
    yields: Object.fromEntries(Object.entries(recipe.yields).map(([servings, amounts]) => [
      servings,
      Object.fromEntries(Object.entries(amounts).map(([id, amount]) => [idOf(id), amount])),
    ])),
  };
}

// Without salt, saturated fat or ingredients, the rules of heart.mjs would be too kind:
// the recipe stays "not reviewed yet", never green.
function reviewHeart({ ingredients, nutrition }) {
  if (ingredients.length && Number.isFinite(nutrition.salt) && Number.isFinite(nutrition.satFat)) {
    return heartReview({ ingredients, nutrition });
  }
  return { level: "unknown", summary: "Cette recette importée n'a pas encore été évaluée pour le cœur.", goods: [], swaps: [] };
}

async function savePhoto(id, imagePath) {
  if (!imagePath) return null;
  try {
    const response = await fetch(`${PHOTO_BASE}${imagePath}`, { headers: HEADERS });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const name = `imports/${id}.webp`;
    mkdirSync(resolve(imagesDir, "imports"), { recursive: true });
    await sharp(Buffer.from(await response.arrayBuffer())).resize(PHOTO_WIDTH).webp({ quality: 70 }).toFile(resolve(imagesDir, name));
    return [name, 1, 1, 0, 0];
  } catch (error) {
    console.warn("[import-recipe] no photo", error.message);
    return null;
  }
}

export async function importRecipe(input) {
  const page = readPage(await readSource(input));
  if (!page) throw new Error("cette page ne contient pas de recette HelloFresh.");
  if (!/^[\w-]+$/.test(page.id)) throw new Error("cette recette a un numéro inattendu.");

  const data = JSON.parse(readFileSync(dataPath, "utf8"));
  const index = data.recipes.findIndex(({ id }) => id === page.id);
  const existing = data.recipes[index];

  const recipe = reuseIngredientIds(readRecipe(page), data);
  // Importing again refreshes the recipe but keeps its orders and photos
  const photo = existing?.thumb ? null : await savePhoto(page.id, page.imagePath);
  const steps = recipe.steps.map((step, i) => ({ ...step, sprite: existing?.stepSheet ? existing.steps[i]?.sprite ?? null : null }));

  const imported = {
    ...recipe,
    url: isRecipeUrl(recipe.url ?? "") ? recipe.url : null,
    source: "www.hellofresh.fr",
    totalTime: recipe.totalTime || recipe.prepTime,
    steps,
    orders: existing?.orders ?? { count: 1, stars: 2, last: new Date().toISOString().slice(0, 10) },
    heart: reviewHeart(recipe),
    stepSheet: existing?.stepSheet ?? null,
    thumb: existing?.thumb ?? photo,
    hero: existing?.hero ?? photo,
  };
  if (existing) data.recipes[index] = imported;
  else data.recipes.push(imported);

  writeFileSync(dataPath, `${JSON.stringify(data, null, 2)}\n`);
  syncData();
  return { id: imported.id, name: imported.name };
}

if (resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  for (const input of process.argv.slice(2)) {
    const { id, name } = await importRecipe(input);
    console.log(`[import-recipe] ${name} (${id})`);
  }
}
