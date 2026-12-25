import { z } from "zod";

/** What the parents keep about one recipe. One document per recipe id. */
export const RecipeNoteSchema = z
  .object({
    comment: z.string().optional(),
    hidden: z.boolean().optional(),
    // "Note Perso", 1 to 5; 0 once removed
    stars: z.number().optional(),
    // "reproduite": times cooked again at home
    cooked: z.number().optional(),
    // Kept from the artifact version for imports; no longer shown.
    rating: z.number().optional(),
    updatedAt: z.string().optional(),
  })
  .passthrough();

export type RecipeNote = z.infer<typeof RecipeNoteSchema>;
export type RecipeNotePatch = Partial<Omit<RecipeNote, "updatedAt">>;
export type NotesMap = Record<string, RecipeNote>;
