// Turns a HelloFresh page into a recipe of the app. Runs on the computer (import-recipe.mjs) and in the browser (src/core/onlineRecipes.ts).
import { heartReview } from "../../scripts/heart.mjs";
import { readPage, readRecipe } from "../../scripts/hellofresh.mjs";

const RECIPE_HOSTS = new Set(["www.hellofresh.fr", "hellofresh.fr"]);

export function isRecipeUrl(text) {
  if (!URL.canParse(text)) return false;
  const { protocol, hostname, pathname } = new URL(text);
  return protocol === "https:" && RECIPE_HOSTS.has(hostname) && pathname.includes("/recipes/");
}

/** The raw recipe of a page. The messages are shown as they are to the parents. */
export function readRecipePage(html) {
  const page = readPage(html);
  if (!page) throw new Error("cette page ne contient pas de recette HelloFresh.");
  if (!/^[\w-]+$/.test(page.id)) throw new Error("cette recette a un numéro inattendu.");
  return page;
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

/**
 * The recipe as the app uses it. `data` is what the app already has: { recipes, icons }.
 * `photo` is a sprite cell, or null. When the recipe exists already, its orders and photos are kept.
 */
export function buildImportedRecipe(page, data, photo, existing) {
  const recipe = reuseIngredientIds(readRecipe(page), data);
  return {
    ...recipe,
    url: isRecipeUrl(recipe.url ?? "") ? recipe.url : null,
    source: "www.hellofresh.fr",
    totalTime: recipe.totalTime || recipe.prepTime,
    steps: recipe.steps.map((step, i) => ({ ...step, sprite: existing?.stepSheet ? existing.steps[i]?.sprite ?? null : null })),
    orders: existing?.orders ?? { count: 1, stars: 2, last: new Date().toISOString().slice(0, 10) },
    heart: reviewHeart(recipe),
    stepSheet: existing?.stepSheet ?? null,
    thumb: existing?.thumb ?? photo,
    hero: existing?.hero ?? photo,
  };
}
