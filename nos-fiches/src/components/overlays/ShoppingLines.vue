<template>
  <ul class="ShoppingLines">
    <li
      v-for="line in lines"
      :key="line.key"
      class="flex items-center gap-2 border-b border-line py-1.5"
      :class="{ 'ShoppingLines__Done': isDone(line) }">
      <label class="grid min-w-0 flex-1 cursor-pointer grid-cols-[24px_36px_1fr] items-center gap-2.5 py-1">
        <input
          type="checkbox"
          class="size-5 accent-accent"
          :checked="checked[line.key] ?? false"
          @change="setChecked(line.key, ($event.target as HTMLInputElement).checked)">
        <IngredientIcon
          :ingredient-id="line.ingredientId"
          :size="36" />
        <span class="ShoppingLines__Text min-w-0">
          {{ line.name }}
          <span
            v-if="line.recipeCount > 1"
            class="block text-xs text-muted">{{ t("cart.inRecipes", { count: line.recipeCount }) }}</span>
        </span>
      </label>
      <StepperButtons
        :less-label="t('cart.less', { name: line.name })"
        :more-label="t('cart.more', { name: line.name })"
        :is-at-minimum="nextAdjustment(line, adjustmentOf(line), -1) === adjustmentOf(line)"
        @step="setAdjustment(line.key, nextAdjustment(line, adjustmentOf(line), $event))">
        <span class="ShoppingLines__Text w-[62px] text-center text-sm leading-tight font-bold tabular-nums">
          {{ adjustedQuantity(line, adjustmentOf(line)) }}
        </span>
      </StepperButtons>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import IngredientIcon from "@/components/ui/IngredientIcon.vue";
import StepperButtons from "@/components/ui/StepperButtons.vue";
import { useBasket } from "@/composables/useBasket";
import { adjustedQuantity, isZeroed, nextAdjustment, type ShoppingLine } from "@/engine/shopping.utils";

defineProps<{ lines: ShoppingLine[] }>();

const { t } = useI18n();
const { checked, setChecked, adjustments, setAdjustment } = useBasket();

function adjustmentOf(line: ShoppingLine): number {
  return adjustments.value[line.key] ?? 0;
}

function isDone(line: ShoppingLine): boolean {
  return !!checked.value[line.key] || isZeroed(line, adjustmentOf(line));
}
</script>

<style scoped>
.ShoppingLines__Done .ShoppingLines__Text {
  color: var(--muted);
  text-decoration: line-through;
}
</style>
