import { z } from "zod";
import { RecipeNoteSchema } from "@/core/notes/RecipeNote";

/**
 * Everything the parents save in the app. The names in `settings` are chosen by the composables that own them.
 * `notes` holds whole notes from before December 2026: only read now, notes are saved field by field in `settings`.
 */
export const SavedDataSchema = z.object({
  notes: z.record(z.string(), RecipeNoteSchema),
  settings: z.record(z.string(), z.object({
    value: z.unknown(),
    updatedAt: z.string().optional(),
  })),
});

export type SavedData = z.infer<typeof SavedDataSchema>;

export const NO_DATA: SavedData = { notes: {}, settings: {} };

export function isEmpty({ notes, settings }: SavedData): boolean {
  return !Object.keys(notes).length && !Object.keys(settings).length;
}

/** Notes and settings of `changes` replace those of `data`. */
export function applyChanges(data: SavedData, changes: Partial<SavedData>): SavedData {
  return {
    notes: { ...data.notes, ...changes.notes },
    settings: { ...data.settings, ...changes.settings },
  };
}
