import type { NotesRepository } from "@/core/notes/NotesRepository";
import { mergeOverrides } from "@/core/notes/notesBackup";
import { RecipeNoteSchema, type NotesMap, type RecipeNote } from "@/core/notes/RecipeNote";

const STORAGE_KEY = "notes";
// Until December 2026 stars and counts were kept apart. Merged into the notes once, then left untouched as a safety copy.
const STAR_OVERRIDES_KEY = "recipe-star-overrides";
const COOKED_OVERRIDES_KEY = "recipe-cooked-overrides";
const OVERRIDES_MERGED_KEY = "notes-overrides-merged";

/** Notes kept in this browser's localStorage. Syncs between tabs, not between devices. */
export default class LocalNotesRepository implements NotesRepository {

  readonly isShared = false;

  constructor() {
    this._mergeOldOverrides();
  }

  public subscribe(onChange: (notes: NotesMap) => void, _onError: (error: Error) => void): () => void {
    const onStorage = (event: StorageEvent): void => {
      if (event.key === STORAGE_KEY) onChange(this._read());
    };
    window.addEventListener("storage", onStorage);
    onChange(this._read());
    return () => window.removeEventListener("storage", onStorage);
  }

  public async save(recipeId: string, note: RecipeNote): Promise<void> {
    const notes = { ...this._read(), [recipeId]: note };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch (error) {
      console.error("[LocalNotesRepository] save failed", error);
      throw error;
    }
  }

  private _mergeOldOverrides(): void {
    if (localStorage.getItem(OVERRIDES_MERGED_KEY)) return;
    try {
      const read = (key: string): unknown => JSON.parse(localStorage.getItem(key) ?? "{}");
      const notes = mergeOverrides(this._read(), read(STAR_OVERRIDES_KEY), read(COOKED_OVERRIDES_KEY));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
      localStorage.setItem(OVERRIDES_MERGED_KEY, new Date().toISOString());
    } catch (error) {
      console.error("[LocalNotesRepository] old stars and counts not merged, retrying next time", error);
    }
  }

  private _read(): NotesMap {
    try {
      const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
      const notes: NotesMap = {};
      for (const [id, value] of Object.entries(raw)) {
        const parsed = RecipeNoteSchema.safeParse(value);
        if (parsed.success) {
          notes[id] = parsed.data;
        } else if (value && typeof value === "object" && !Array.isArray(value)) {
          notes[id] = { ...(value as Record<string, unknown>) } as RecipeNote;
        }
      }
      return notes;
    } catch (error) {
      console.warn("[LocalNotesRepository] unreadable notes, starting empty", error);
      return {};
    }
  }

}
