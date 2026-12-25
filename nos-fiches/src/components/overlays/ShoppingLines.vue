<template>
  <ul class="ShoppingLines">
    <li
      v-for="line in lines"
      :key="line.key">
      <label class="ShoppingLines__Line grid cursor-pointer grid-cols-[24px_36px_1fr_auto] items-center gap-2.5 border-b border-line py-[7px]">
        <input
          type="checkbox"
          class="size-5 accent-accent"
          :checked="checked[line.key] ?? false"
          @change="setChecked(line.key, ($event.target as HTMLInputElement).checked)">
        <IngredientIcon
          :ingredient-id="line.ingredientId"
          :size="36" />
        <span class="ShoppingLines__Text">
          {{ line.name }}
          <span
            v-if="line.recipeCount > 1"
            class="block text-xs text-muted">{{ t("cart.inRecipes", { count: line.recipeCount }) }}</span>
        </span>
        <span class="ShoppingLines__Text flex items-center justify-end gap-1.5 text-right text-sm font-bold tabular-nums">
          <button
            type="button"
            class="px-1.5 py-0.5 text-xs font-bold rounded border border-line bg-chip/50 hover:bg-chip active:scale-95 transition select-none"
            :aria-label="`Diminuer ${line.name}`"
            @click.prevent.stop="decrement(line)">
            −
          </button>
          <span class="min-w-[3.2rem] text-center">{{ displayQuantity(line) }}</span>
          <button
            type="button"
            class="px-1.5 py-0.5 text-xs font-bold rounded border border-line bg-chip/50 hover:bg-chip active:scale-95 transition select-none"
            :aria-label="`Augmenter ${line.name}`"
            @click.prevent.stop="increment(line)">
            +
          </button>
        </span>
      </label>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import IngredientIcon from "@/components/ui/IngredientIcon.vue";
import { usePreferences } from "@/composables/usePreferences";
import { formatAdjustedLine, getStepForLine, type ShoppingLine } from "@/engine/shopping.utils";

defineProps<{ lines: ShoppingLine[] }>();

const { t } = useI18n();
const { checked, setChecked, ingredientAdjustments, adjustIngredient } = usePreferences();

function displayQuantity(line: ShoppingLine): string {
  const delta = ingredientAdjustments.value[line.key] ?? 0;
  return formatAdjustedLine(line, delta);
}

function increment(line: ShoppingLine) {
  const step = getStepForLine(line);
  adjustIngredient(line.key, step);
}

function decrement(line: ShoppingLine) {
  const step = getStepForLine(line);
  const currentDelta = ingredientAdjustments.value[line.key] ?? 0;
  const baseAmount = line.rawAmounts[0]?.[1] ?? 0;
  if (baseAmount + currentDelta <= 0) return;
  const actualDelta = Math.max(-step, -(baseAmount + currentDelta));
  adjustIngredient(line.key, actualDelta);
}
</script>

<style scoped>
.ShoppingLines__Line:has(input:checked) .ShoppingLines__Text {
  color: var(--muted);
  text-decoration: line-through;
}
</style>