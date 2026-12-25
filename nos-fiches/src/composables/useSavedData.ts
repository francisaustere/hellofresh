import { computed, readonly, ref, shallowRef, type ComputedRef, type Ref, type WritableComputedRef } from "vue";
import { useToast } from "@/composables/useToast";
import type { Account } from "@/core/account";
import type { NotesMap } from "@/core/notes/RecipeNote";
import { NO_DATA } from "@/core/saved/SavedData";
import SavedDataStore from "@/core/saved/SavedDataStore";
import { SignInNeededError } from "@/core/server";
import { i18n } from "@/i18n";

// How long a tick made on the phone takes to show on the computer
const REFRESH_DELAY_MS = 10_000;

const data = shallowRef(NO_DATA);
const account = shallowRef<Account | null>(null);
const isSaved = ref(true);

const store = new SavedDataStore({
  onChange: (next) => {
    data.value = next;
  },
  onSaved: () => {
    isSaved.value = true;
  },
  onFailed: (error) => {
    // Back to the sign-in page. What is not saved yet waits in the browser.
    if (error instanceof SignInNeededError) location.reload();
    if (!store.hasUnsaved) return;
    console.error("[useSavedData] save failed", error);
    if (isSaved.value) useToast().showToast(i18n.global.t(account.value ? "saved.failedOnline" : "saved.failed"));
    isSaved.value = false;
  },
});

/** To call once, before anything is shown: a change made before the data is there would replace it. */
export async function loadSavedData(): Promise<void> {
  await store.load();
  account.value = store.account;
  // The app may be open elsewhere. Both listen as long as the page lives.
  window.addEventListener("focus", () => void store.refresh());
  if (!store.account) return;
  setInterval(() => {
    if (document.visibilityState === "visible") void store.refresh();
  }, REFRESH_DELAY_MS);
}

/** Who is signed in. Null on the parents' computer, where there is no account. */
export function useAccount(): Readonly<Ref<Account | null>> {
  return account;
}

function isSame(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** One saved value, by name. Written as a whole: assign a new object or list, don't change it in place. */
export function useSavedSetting<T>(name: string, fallback: T): WritableComputedRef<T> {
  return computed({
    get: () => (data.value.settings[name]?.value ?? fallback) as T,
    set: (value) => {
      if (!isSame(value, data.value.settings[name]?.value ?? fallback)) store.save({ [name]: value });
    },
  });
}

/** Until December 2026 records were saved whole, under their name alone. The basket was a list: positions become its values. */
function readWhole<T>(name: string): Record<string, T> {
  const whole = data.value.settings[name]?.value;
  if (Array.isArray(whole)) return Object.fromEntries(whole.map((key, position) => [String(key), position as T]));
  return { ...whole as Record<string, T> | undefined };
}

/**
 * Saved values by key, for what two people may change at the same time: each key is saved on its own ("checked/ail"),
 * so ticking the garlic on the phone does not undo the onion ticked on the computer. Assign a new object to change it.
 */
export function useSavedRecord<T>(name: string): WritableComputedRef<Record<string, T>> {
  const prefix = `${name}/`;
  const record = computed<Record<string, T>>({
    get: (previous) => {
      const next = readWhole<T>(name);
      for (const [key, { value }] of Object.entries(data.value.settings)) {
        if (!key.startsWith(prefix)) continue;
        if (value === null) delete next[key.slice(prefix.length)];
        else next[key.slice(prefix.length)] = value as T;
      }
      return previous && isSame(previous, next) ? previous : next;
    },
    set: (next) => {
      const current = record.value;
      const changed = [...new Set([...Object.keys(current), ...Object.keys(next)])].filter((key) => !isSame(current[key], next[key]));
      if (!changed.length) return;
      store.save(Object.fromEntries(changed.map((key) => [prefix + key, next[key] ?? null])));
    },
  });
  return record;
}

/** Replaces a whole record in one go, in the order given. For a file loaded at once, not for changes made one by one. */
export function replaceSavedRecord(name: string, next: Record<string, unknown>): void {
  const prefix = `${name}/`;
  // Values saved one by one win over the whole record, removed ones included: they are all brought in line
  const single = Object.keys(data.value.settings)
    .filter((key) => key.startsWith(prefix))
    .map((key) => [key, next[key.slice(prefix.length)] ?? null]);
  store.save({ ...Object.fromEntries(single), [name]: next });
}

// One saved value per field, "note/<recipe>/<field>": stars given on the computer leave the comment typed on the phone alone
const NOTE_PREFIX = "note/";

const notes = computed<NotesMap>((previous) => {
  const next = { ...data.value.notes };
  for (const [name, { value, updatedAt = "" }] of Object.entries(data.value.settings)) {
    if (!name.startsWith(NOTE_PREFIX)) continue;
    const [, id, field] = name.split("/");
    if (!id || !field) continue;
    const note = next[id];
    next[id] = { ...note, [field]: value ?? undefined, updatedAt: updatedAt > (note?.updatedAt ?? "") ? updatedAt : note?.updatedAt };
  }
  return previous && isSame(previous, next) ? previous : next;
});

function saveNotes(changes: NotesMap): void {
  const values = Object.entries(changes).flatMap(([id, note]) => Object.entries(note)
    .filter(([field, value]) => field !== "updatedAt" && !isSame(value, notes.value[id]?.[field]))
    .map(([field, value]) => [`${NOTE_PREFIX}${id}/${field}`, value ?? null] as const));
  if (values.length) store.save(Object.fromEntries(values));
}

export type UseSavedNotesReturn = {
  notes: ComputedRef<NotesMap>,
  /** False while the last changes wait in the browser because the database cannot be reached. */
  isSaved: Readonly<Ref<boolean>>,
  /** Saves the given fields of the given notes. The others stay as they are. */
  saveNotes: (changes: NotesMap) => void,
};

export function useSavedNotes(): UseSavedNotesReturn {
  return { notes, isSaved: readonly(isSaved), saveNotes };
}
