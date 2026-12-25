import { z } from "zod";
import { post } from "@/core/localServer";

/** Importing and syncing write files in the project: only `npm run dev` can do it, not a built version of the app. */
export const hasProjectTools = import.meta.env.DEV;

/** Imports a recipe from a HelloFresh link or a saved .html page. Returns its name. */
export async function importRecipe(source: string): Promise<string> {
  const { recipe } = await post("/api/import-recipe", z.object({ recipe: z.object({ name: z.string() }) }), { url: source });
  return recipe.name;
}

/** Copies the recipes of site-parents/ into the app. */
export async function syncData(): Promise<void> {
  await post("/api/portage-app", z.object({}));
}
