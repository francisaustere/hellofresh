<template>
  <form
    class="ImportForm grid justify-items-start gap-2"
    @submit.prevent="submit">
    <div class="flex flex-wrap items-center gap-2">
      <input
        v-model.trim="source"
        type="text"
        required
        class="ImportForm__Field min-w-[260px] flex-1 rounded-full border-[1.5px] border-line bg-surface px-3.5 py-2 text-base"
        :aria-label="t('import.label')"
        :placeholder="t('import.placeholder')"
        :disabled="isRunning">
      <button
        type="submit"
        class="Chip"
        :disabled="isRunning">{{ isRunning ? t("import.running") : t("import.submit") }}</button>
    </div>
    <p
      v-if="message"
      class="text-sm font-medium"
      :class="hasFailed ? 'text-bad' : 'text-ok'"
      role="status">{{ message }}</p>
  </form>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { importRecipe } from "@/core/projectTools";

const RELOAD_DELAY_MS = 1200;

const { t } = useI18n();

const source = ref("");
const message = ref("");
const isRunning = ref(false);
const hasFailed = ref(false);

async function submit(): Promise<void> {
  isRunning.value = true;
  hasFailed.value = false;
  message.value = "";
  try {
    message.value = t("import.done", { name: await importRecipe(source.value) });
    // The recipes are read once at startup
    setTimeout(() => location.reload(), RELOAD_DELAY_MS);
  } catch (error) {
    console.error("[ImportForm] import failed", error);
    hasFailed.value = true;
    message.value = t("import.failed", { reason: error instanceof Error ? error.message : String(error) });
  } finally {
    isRunning.value = false;
  }
}
</script>

<style scoped>
.ImportForm__Field:focus {
  border-color: var(--accent);
  outline: none;
}
</style>
