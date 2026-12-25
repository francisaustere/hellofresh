<template>
  <ModalDialog
    class="ExportDialog"
    :title="t('export.askTitle')"
    @close="emit('close')">
    <p class="text-sm text-muted">{{ t("export.ask") }}</p>
    <div class="grid gap-1">
      <label
        v-for="recipe in recipes"
        :key="recipe.id"
        class="flex cursor-pointer items-center gap-3 py-1.5 leading-tight">
        <input
          v-model="chosen"
          type="checkbox"
          class="size-5 flex-none accent-accent"
          :value="recipe.id">
        {{ t("export.recipe", { name: recipe.name, count: servingsOf(recipe) }) }}
      </label>
    </div>
    <button
      type="button"
      class="Btn justify-center"
      @click="emit('confirm', chosen)">{{ t("export.confirm") }}</button>
  </ModalDialog>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import ModalDialog from "@/components/ui/ModalDialog.vue";
import { useBasket } from "@/composables/useBasket";

const emit = defineEmits<{ close: [], confirm: [cookedIds: string[]] }>();

const { t } = useI18n();
const { recipes, servingsOf } = useBasket();

const chosen = ref(recipes.value.map((recipe) => recipe.id));
</script>
