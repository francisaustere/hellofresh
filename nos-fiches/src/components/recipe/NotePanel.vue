<template>
  <div class="NotePanel mt-4 mb-7 grid gap-2.5 rounded-card bg-chip p-3.5">
    <label
      class="Label"
      :for="fieldId">{{ t("note.label") }}</label>
    <textarea
      :id="fieldId"
      v-model="draft"
      class="NotePanel__Field min-h-16 w-full resize-y rounded-[10px] border-[1.5px] border-line bg-surface px-2.5 py-2 text-[15px]"
      :placeholder="t('note.placeholder')"
      @input="onInput"
      @blur="save"></textarea>
    <span class="text-[13px] text-muted">{{ savedText }}</span>
    <button
      type="button"
      class="justify-self-start py-1 text-sm text-muted underline"
      @click="emit('hide')">
      {{ t("note.hide") }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useDebounceFn } from "@vueuse/core";
import { useNotes } from "@/composables/useNotes";
import { useAccount } from "@/composables/useSavedData";

// Saved after a pause in typing, on blur, and when leaving the recipe.
const SAVE_DELAY_MS = 800;

const props = defineProps<{ recipeId: string }>();
const emit = defineEmits<{ hide: [] }>();

const { t } = useI18n();
const { noteOf, saveNote, isSaved } = useNotes();
const account = useAccount();

const fieldId = computed(() => `note-${props.recipeId}`);
const savedText = computed(() => {
  if (account.value) return isSaved.value ? t("note.savedOnline") : t("note.notSavedOnline");
  return isSaved.value ? t("note.saved") : t("note.notSaved");
});
const savedComment = computed(() => noteOf(props.recipeId).comment ?? "");
const draft = ref(savedComment.value);
// Typed here and not saved yet
const isEdited = ref(false);

// Follow changes from another tab, unless something was typed here. Our own save comes back trimmed: the space being typed stays.
watch(savedComment, (comment) => {
  if (!isEdited.value && comment !== draft.value.trim()) draft.value = comment;
});

const saveLater = useDebounceFn(save, SAVE_DELAY_MS);

function onInput(): void {
  isEdited.value = true;
  void saveLater();
}

function save(): void {
  if (!isEdited.value) return;
  isEdited.value = false;
  const comment = draft.value.trim();
  if (comment !== savedComment.value) saveNote(props.recipeId, { comment });
}

onBeforeUnmount(save);
</script>

<style scoped>
.NotePanel__Field:focus {
  border-color: var(--accent);
  outline: none;
}
</style>
