import { mergeOverrides } from "@/core/notes/notesBackup";
import { RecipeNoteSchema, type NotesMap, type RecipeNote } from "@/core/notes/RecipeNote";
import { applyChanges, isEmpty, NO_DATA, SavedDataSchema, type SavedData } from "@/core/saved/SavedData";

// Until December 2026 the app saved in the browser, under these keys. They are only read now, and left as a safety copy.
const NOTES_KEY = "notes";
const STAR_OVERRIDES_KEY = "recipe-star-overrides";
const COOKED_OVERRIDES_KEY = "recipe-cooked-overrides";
// Set once stars and counts, first kept apart, were put into the notes
const OVERRIDES_MERGED_KEY = "notes-overrides-merged";
const JSON_SETTINGS = ["store-mapping", "ingredient-custom-types", "cart", "cartServings", "checked", "ingredientAdjustments", "seasonIndex"];
// Was saved as plain text
const SORT_SETTING = "gallery-sort-criteria";
// Season of the day, and order by frequency
const DEFAULT_CHOICES: unknown[] = [-1, "frequency"];

/** Changes the database has not received yet: the app was closed, or the program stopped, before the answer. */
const UNSAVED_KEY = "unsaved";

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? undefined;
  } catch (error) {
    console.warn(`[browserData] "${key}" is unreadable, ignored`, error);
    return undefined;
  }
}

function readNotes(): NotesMap {
  const notes: NotesMap = {};
  for (const [id, value] of Object.entries(read(NOTES_KEY) ?? {})) {
    const parsed = RecipeNoteSchema.safeParse(value);
    if (parsed.success) notes[id] = parsed.data;
  }
  if (localStorage.getItem(OVERRIDES_MERGED_KEY)) return notes;
  return mergeOverrides(notes, read(STAR_OVERRIDES_KEY), read(COOKED_OVERRIDES_KEY));
}

/** The most recent note wins, field by field; the database wins when neither has a date. */
function mergeNote(inBrowser: RecipeNote, inDatabase: RecipeNote = {}): RecipeNote {
  const isNewer = (inBrowser.updatedAt ?? "") > (inDatabase.updatedAt ?? "");
  return isNewer ? { ...inDatabase, ...inBrowser } : { ...inBrowser, ...inDatabase };
}

function hasSameFields(a: RecipeNote, b: RecipeNote = {}): boolean {
  return Object.keys(a).every((field) => a[field] === b[field]);
}

/** Earlier versions also wrote their defaults: taken over, they would hide the real choices of another browser. */
function isUnset(value: unknown): boolean {
  return value === undefined || DEFAULT_CHOICES.includes(value) || (typeof value === "object" && value !== null && !Object.keys(value).length);
}

/** What this browser still holds from earlier versions and the database does not. Empty once everything was taken over. */
export function findBrowserData(database: SavedData): SavedData {
  const notes = Object.entries(readNotes())
    .map(([id, note]) => [id, mergeNote(note, database.notes[id])] as const)
    .filter(([id, note]) => !hasSameFields(note, database.notes[id]));
  const settings = [
    ...JSON_SETTINGS.map((name) => [name, { value: read(name) }] as const),
    [SORT_SETTING, { value: localStorage.getItem(SORT_SETTING) ?? undefined }] as const,
  ].filter(([name, { value }]) => !isUnset(value) && !(name in database.settings));
  return { notes: Object.fromEntries(notes), settings: Object.fromEntries(settings) };
}

export function readUnsaved(): SavedData {
  return SavedDataSchema.catch(NO_DATA).parse(read(UNSAVED_KEY));
}

export function holdUnsaved(changes: SavedData): void {
  localStorage.setItem(UNSAVED_KEY, JSON.stringify(applyChanges(readUnsaved(), changes)));
}

/** Forgets the changes the database now has. Another tab may still hold others, or more recent ones. */
export function releaseUnsaved(sent: SavedData): void {
  const held = readUnsaved();
  const isWaiting = (kind: keyof SavedData) => ([key, { updatedAt }]: [string, { updatedAt?: string }]): boolean =>
    updatedAt !== sent[kind][key]?.updatedAt;
  const waiting: SavedData = {
    notes: Object.fromEntries(Object.entries(held.notes).filter(isWaiting("notes"))),
    settings: Object.fromEntries(Object.entries(held.settings).filter(isWaiting("settings"))),
  };
  if (isEmpty(waiting)) localStorage.removeItem(UNSAVED_KEY);
  else localStorage.setItem(UNSAVED_KEY, JSON.stringify(waiting));
}
