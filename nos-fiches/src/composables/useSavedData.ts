import { computed, readonly, ref, shallowRef, type ComputedRef, type Ref, type WritableComputedRef } from "vue";
import { useToast } from "@/composables/useToast";
import type { NotesMap } from "@/core/notes/RecipeNote";
import { NO_DATA } from "@/core/saved/SavedData";
import SavedDataStore from "@/core/saved/SavedDataStore";
import { i18n } from "@/i18n";

const data = shallowRef(NO_DATA);
const isSaved = ref(true);
const store = new SavedDataStore({
  onChange: (next) => {
    data.value = next;
  },
  onSaved: () => {
    isSaved.value = true;
  },
  onSaveFailed: (error) => {
    isSaved.value = false;
    console.error("[useSavedData] save failed", error);
    useToast().showToast(i18n.global.t("saved.failed"));
  },
});

/** To call once, before anything is shown: a change made before the data is there would replace it. */
export async function loadSavedData(): Promise<void> {
  await store.load();
  // The app may be open in another browser of this computer. Listens as long as the page lives.
  window.addEventListener("focus", () => void store.refresh());
}

/** One saved value, by name. Written as a whole: assign a new object or list, don't change it in place. */
export function useSavedSetting<T>(name: string, fallback: T): WritableComputedRef<T> {
  return computed({
    get: () => (data.value.settings[name]?.value ?? fallback) as T,
    set: (value) => {
      if (JSON.stringify(value) === JSON.stringify(data.value.settings[name]?.value ?? fallback)) return;
      store.save({ settings: { [name]: { value, updatedAt: new Date().toISOString() } } });
    },
  });
}

export type UseSavedNotesReturn = {
  notes: ComputedRef<NotesMap>,
  /** False while the last changes wait in the browser because the database cannot be reached. */
  isSaved: Readonly<Ref<boolean>>,
  saveNotes: (changes: NotesMap) => void,
};

export function useSavedNotes(): UseSavedNotesReturn {
  return {
    notes: computed(() => data.value.notes),
    isSaved: readonly(isSaved),
    saveNotes: (notes) => store.save({ notes }),
  };
}
