import type { ComputedRef, Ref } from "vue";
import { useSavedNotes } from "@/composables/useSavedData";
import type { NotesMap, RecipeNote, RecipeNotePatch } from "@/core/notes/RecipeNote";

const { notes, isSaved, saveNotes } = useSavedNotes();

export type UseNotesReturn = {
  notes: ComputedRef<NotesMap>,
  isSaved: Readonly<Ref<boolean>>,
  noteOf: (id: string) => Partial<RecipeNote>,
  isHidden: (id: string) => boolean,
  saveNote: (id: string, patch: RecipeNotePatch) => void,
  addCooked: (id: string, delta: number) => void,
  importNotes: (incoming: NotesMap) => void,
};

export function useNotes(): UseNotesReturn {
  const noteOf = (id: string): Partial<RecipeNote> => notes.value[id] ?? {};
  const isHidden = (id: string): boolean => !!notes.value[id]?.hidden;

  const mergeNotes = (incoming: NotesMap): void => {
    const updatedAt = new Date().toISOString();
    saveNotes(Object.fromEntries(Object.entries(incoming).map(([id, note]) => [id, { ...noteOf(id), ...note, updatedAt }])));
  };

  const saveNote = (id: string, patch: RecipeNotePatch): void => mergeNotes({ [id]: patch });

  const addCooked = (id: string, delta: number): void => {
    saveNote(id, { cooked: Math.max(0, (noteOf(id).cooked ?? 0) + delta) });
  };

  return { notes, isSaved, noteOf, isHidden, saveNote, addCooked, importNotes: mergeNotes };
}
