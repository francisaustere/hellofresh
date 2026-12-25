import type { Recipe } from "@/engine/recipe.schema";

export const MAX_STARS = 5;

// Times made (delivered + cooked again) needed for 1, 2, 3, 4 and 5 stars
const STAR_STEPS = [1, 2, 4, 6, 9];

export function timesMade(recipe: Recipe, cooked: number): number {
  return recipe.orders.count + cooked;
}

/** "Fréquence" stars: the same on the card and on the recipe page. */
export function frequencyStars(times: number): number {
  return STAR_STEPS.filter((step) => times >= step).length;
}
