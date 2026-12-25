import type { RecipeNote } from "@/core/notes/RecipeNote";
import { timesMade } from "@/engine/frequency.utils";
import type { Recipe } from "@/engine/recipe.schema";

export const SORTS = ["name", "frequency", "rating", "fastest"] as const;
export type SortKey = typeof SORTS[number];

type NoteOf = (id: string) => Partial<RecipeNote>;

// Names saved by earlier versions
const OLD_SORTS: Record<string, SortKey> = { max_auto_or_user: "name", max_auto: "frequency", max_user: "rating" };

export function toSortKey(stored: string): SortKey {
  return SORTS.find((sort) => sort === stored) ?? OLD_SORTS[stored] ?? "frequency";
}

function duration(recipe: Recipe): number {
  return recipe.totalTime || recipe.prepTime || Infinity;
}

/** Sorted copy; ties go to the recipe made most often. */
export function sortRecipes(recipes: Recipe[], sort: SortKey, noteOf: NoteOf): Recipe[] {
  const times = (recipe: Recipe): number => timesMade(recipe, noteOf(recipe.id).cooked ?? 0);
  const compare: Record<SortKey, (a: Recipe, b: Recipe) => number> = {
    name: (a, b) => a.name.localeCompare(b.name, "fr", { sensitivity: "base" }),
    frequency: () => 0,
    rating: (a, b) => (noteOf(b.id).stars ?? 0) - (noteOf(a.id).stars ?? 0),
    // Two recipes without a time are equal: Infinity - Infinity is NaN
    fastest: (a, b) => (duration(a) === duration(b) ? 0 : duration(a) - duration(b)),
  };
  return [...recipes].sort((a, b) => compare[sort](a, b) || times(b) - times(a));
}
