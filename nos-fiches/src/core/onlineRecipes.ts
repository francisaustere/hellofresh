import { z } from "zod";
import type { Account } from "@/core/account";
import { post, postForText } from "@/core/server";
import { RecipeSchema, type Recipe, type RecipeData, type SpriteCell } from "@/engine/recipe.schema";
import { i18n } from "@/i18n";

// Recipes imported online are kept in the database of ../en-ligne/, one set per space.

// HelloFresh serves its photos at the size asked for
const PHOTO_BASE = "https://img.hellofresh.com/f_webp,q_70,w_800/hellofresh_s3";

export async function loadOnlineRecipes({ space }: Account): Promise<Recipe[]> {
  const { recipes } = await post("/api/load-recipes", z.object({ recipes: z.array(RecipeSchema) }), { space });
  return recipes;
}

function photoOf(imagePath?: string | null): SpriteCell | null {
  // Goes into a CSS url()
  return imagePath && /^\/[^\s"'()\\]+$/.test(imagePath) ? [PHOTO_BASE + imagePath, 1, 1, 0, 0] : null;
}

/** Imports a recipe from a HelloFresh link, or from a text shared by a phone that holds one. */
export async function importOnlineRecipe(source: string, data: RecipeData, { space }: Account): Promise<Recipe> {
  const { t } = i18n.global;
  const { buildImportedRecipe, isRecipeUrl, readRecipePage } = await import("../../scripts/imported-recipe.mjs");
  const url = source.match(/https?:\/\/\S+/g)?.map((link) => link.replace(/^http:/, "https:")).find(isRecipeUrl);
  if (!url) throw new Error(t("import.needsLink"));

  const page = readRecipePage(await postForText("/api/read-recipe-page", { url, space }));
  const known = data.recipes.find(({ id }) => id === page.id);
  if (known) throw new Error(t("import.known", { name: known.name }));

  // Checked before it is saved: a recipe the app cannot read would keep it from opening
  const recipe = RecipeSchema.parse(buildImportedRecipe(page, data, photoOf(page.imagePath)));
  await post("/api/save-recipe", z.object({}), { recipe, space });
  return recipe;
}
