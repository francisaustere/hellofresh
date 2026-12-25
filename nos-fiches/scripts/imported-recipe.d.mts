import type { Recipe, RecipeData, SpriteCell } from "../src/engine/recipe.schema";

export type RecipePage = { id: string, name: string, imagePath?: string | null };

export function isRecipeUrl(text: string): boolean;
export function readRecipePage(html: string): RecipePage;
export function buildImportedRecipe(page: RecipePage, data: RecipeData, photo: SpriteCell | null, existing?: Recipe): Recipe;
