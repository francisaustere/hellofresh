<template>
  <ModalDialog
    class="AisleDialog"
    :title="t('aisle.askTitle')"
    @close="emit('close')">
    <label class="grid gap-3">
      <span>{{ t("aisle.ask", { name: product }) }}</span>
      <select
        v-model="chosen"
        class="w-full rounded-[10px] border-[1.5px] border-line bg-surface p-2.5 text-base">
        <option
          disabled
          :value="null">{{ t("aisle.choose") }}</option>
        <option
          v-for="aisle in choices"
          :key="`${aisle.category}-${aisle.order}`"
          :value="aisle">{{ t("aisle.name", { categories: aisle.category, order: aisle.order }) }}</option>
      </select>
    </label>
    <div class="flex flex-wrap justify-end gap-2">
      <button
        type="button"
        class="Btn Btn--ghost"
        @click="emit('close')">{{ t("aisle.cancel") }}</button>
      <button
        type="button"
        class="Btn"
        :disabled="!chosen"
        @click="chosen && emit('choose', chosen)">{{ t("aisle.save") }}</button>
    </div>
  </ModalDialog>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import ModalDialog from "@/components/ui/ModalDialog.vue";
import { useAisles } from "@/composables/useAisles";
import type { Aisle } from "@/engine/aisle.utils";

defineProps<{ product: string }>();
const emit = defineEmits<{ close: [], choose: [aisle: Aisle] }>();

const { t } = useI18n();
const { choices } = useAisles();

const chosen = ref<Aisle | null>(null);
</script>
