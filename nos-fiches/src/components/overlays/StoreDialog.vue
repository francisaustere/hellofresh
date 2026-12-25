<template>
  <ModalDialog
    class="StoreDialog"
    :title="t('store.title')"
    @close="emit('close')">
    <label
      v-for="input in inputs"
      :key="input.label"
      class="StoreDialog__File Btn Btn--ghost cursor-pointer justify-center text-center">
      {{ input.label }}
      <input
        type="file"
        class="sr-only"
        :accept="input.accept"
        @change="load($event, input.read)">
    </label>
    <button
      type="button"
      class="Btn Btn--ghost justify-center"
      @click="save">{{ t("store.save") }}</button>
    <div
      v-if="hasProjectTools"
      class="grid gap-1.5">
      <button
        type="button"
        class="Btn justify-center"
        :disabled="isPorting"
        @click="port">{{ isPorting ? t("store.porting") : t("store.port") }}</button>
      <p class="text-center text-[13px] text-muted">{{ t("store.portHint") }}</p>
    </div>
    <button
      v-if="hasAisles"
      type="button"
      class="justify-self-center py-1.5 text-sm text-muted underline"
      @click="reset">{{ t("store.reset") }}</button>
    <div
      v-if="account"
      class="grid justify-items-center gap-1 border-t border-line pt-4 text-sm text-muted">
      <p>{{ t("account.signedIn", { email: account.email }) }}</p>
      <button
        type="button"
        class="py-1.5 underline"
        @click="leave">{{ t("account.signOut") }}</button>
    </div>
  </ModalDialog>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import ModalDialog from "@/components/ui/ModalDialog.vue";
import { useAisles } from "@/composables/useAisles";
import { useNotes } from "@/composables/useNotes";
import { useAccount } from "@/composables/useSavedData";
import { useToast } from "@/composables/useToast";
import { signOut } from "@/core/account";
import { hasProjectTools, syncData } from "@/core/projectTools";
import { formatBackup, parseBackup } from "@/core/notes/notesBackup";
import { formatAisles, parseAisles } from "@/engine/aisle.utils";
import { fileStamp, readTextFile, saveFile } from "@/utils/file.utils";

const RELOAD_DELAY_MS = 2500;

const emit = defineEmits<{ close: [] }>();

const { t } = useI18n();
const { showToast } = useToast();
const { aisles, hasAisles, replaceAisles } = useAisles();
const { notes, importNotes } = useNotes();
const account = useAccount();

const isPorting = ref(false);

const inputs = computed(() => [
  { label: t("store.importAisles"), accept: ".csv", read: readAisles },
  { label: t("store.importNotes"), accept: ".json,application/json", read: readNotes },
]);

function readAisles(content: string): void {
  const loaded = parseAisles(content);
  if (!loaded) {
    showToast(t("store.aislesInvalid"));
    return;
  }
  const undo = replaceAisles(loaded);
  showToast(t("store.aislesLoaded", { count: Object.keys(loaded).length }), undo);
}

function readNotes(content: string): void {
  const loaded = parseBackup(content);
  if (!loaded) {
    showToast(t("store.notesInvalid"));
    return;
  }
  importNotes(loaded);
  showToast(t("store.notesLoaded", { count: Object.keys(loaded).length }));
}

async function load(event: Event, read: (content: string) => void): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  read(await readTextFile(file));
  // Lets the same file be chosen again
  input.value = "";
}

async function saveAll(): Promise<boolean> {
  const stamp = fileStamp();
  const areAislesSaved = !hasAisles.value || await saveFile({
    name: `grand-frais-mapping-${stamp}.csv`,
    content: formatAisles(aisles.value),
    type: "text/csv",
    extension: ".csv",
  });
  return areAislesSaved && saveFile({
    name: `recettes-notes-backup-${stamp}.json`,
    content: formatBackup(notes.value),
    type: "application/json",
    extension: ".json",
  });
}

async function save(): Promise<void> {
  showToast(await saveAll() ? t("store.saved") : t("store.saveCancelled"));
}

async function port(): Promise<void> {
  isPorting.value = true;
  try {
    await syncData();
    showToast(await saveAll() ? t("store.ported") : t("store.saveCancelled"));
    // The recipes are read once at startup
    setTimeout(() => location.reload(), RELOAD_DELAY_MS);
  } catch (error) {
    console.error("[StoreDialog] sync failed", error);
    showToast(t("store.portFailed", { reason: error instanceof Error ? error.message : String(error) }));
  } finally {
    isPorting.value = false;
  }
}

async function leave(): Promise<void> {
  try {
    await signOut();
  } catch (error) {
    console.error("[StoreDialog] sign-out failed", error);
    showToast(t("account.signOutFailed"));
  }
}

function reset(): void {
  showToast(t("store.aislesReset"), replaceAisles({}));
}
</script>

<style scoped>
.StoreDialog__File:focus-within {
  outline: 3px solid var(--hi);
  outline-offset: 2px;
}
</style>
