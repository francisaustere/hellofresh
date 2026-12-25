import { z } from "zod";

/** What the parents keep about one recipe. One document per recipe id. A damaged field is dropped, not the whole note. */
export const RecipeNoteSchema = z
  .object({
    comment: z.string().optional().catch(undefined),
    hidden: z.boolean().optional().catch(undefined),
    // "Note Perso", 1 to 5; 0 once removed
    stars: z.number().optional().catch(undefined),
    // "reproduite": times cooked again at home
    cooked: z.number().optional().catch(undefined),
    // Kept from the artifact version for imports; no longer shown.
    rating: z.number().optional().catch(undefined),
    updatedAt: z.string().optional().catch(undefined),
  })
  .passthrough();

export type RecipeNote = z.infer<typeof RecipeNoteSchema>;
export type RecipeNotePatch = Partial<Omit<RecipeNote, "updatedAt">>;
export type NotesMap = Record<string, RecipeNote>;
