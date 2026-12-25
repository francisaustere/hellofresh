import { z } from "zod";
import { RecipeNoteSchema, type NotesMap } from "@/core/notes/RecipeNote";

const BACKUP_VERSION = 2;

const CountsSchema = z.record(z.string(), z.number());

/**
 * Version 1 files also hold `starOverrides` and `cookedOverrides`: stars and counts were kept apart from the notes,
 * and those were the values on screen.
 */
const BackupSchema = z.object({
  notes: z.record(z.string(), RecipeNoteSchema).default({}),
  starOverrides: CountsSchema.default({}),
  cookedOverrides: CountsSchema.default({}),
});

/** Puts stars and counts that were kept apart back into the notes. They win: they are what the parents saw. */
export function mergeOverrides(notes: NotesMap, stars: unknown, cooked: unknown): NotesMap {
  const merged = { ...notes };
  for (const [id, value] of Object.entries(CountsSchema.catch({}).parse(stars))) merged[id] = { ...merged[id], stars: value };
  for (const [id, value] of Object.entries(CountsSchema.catch({}).parse(cooked))) merged[id] = { ...merged[id], cooked: value };
  return merged;
}

export function formatBackup(notes: NotesMap): string {
  return JSON.stringify({ version: BACKUP_VERSION, exportedAt: new Date().toISOString(), notes }, null, 2);
}

function parseJson(content: string): unknown {
  try {
    return JSON.parse(content);
  } catch {
    return null;
  }
}

/** Notes of a backup file, any version. Null when it holds none or cannot be read. */
export function parseBackup(content: string): NotesMap | null {
  const parsed = BackupSchema.safeParse(parseJson(content));
  if (!parsed.success) return null;
  const notes = mergeOverrides(parsed.data.notes, parsed.data.starOverrides, parsed.data.cookedOverrides);
  return Object.keys(notes).length ? notes : null;
}
