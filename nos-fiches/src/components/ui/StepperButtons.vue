<template>
  <span class="StepperButtons flex items-center gap-1">
    <button
      type="button"
      class="StepperButtons__Button"
      :aria-label="lessLabel"
      :disabled="isAtMinimum"
      @click="emit('step', -1)">{{ t("common.minusGlyph") }}</button>
    <slot />
    <button
      type="button"
      class="StepperButtons__Button"
      :aria-label="moreLabel"
      @click="emit('step', 1)">{{ t("common.plusGlyph") }}</button>
  </span>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";

defineProps<{ lessLabel: string, moreLabel: string, isAtMinimum?: boolean }>();
const emit = defineEmits<{ step: [direction: 1 | -1] }>();

const { t } = useI18n();
</script>

<style scoped>
.StepperButtons__Button {
  display: grid;
  place-items: center;
  flex: none;
  width: 40px;
  height: 40px;
  border: 1.5px solid var(--line);
  border-radius: 999px;
  background: var(--surface);
  font-size: 18px;
  font-weight: 700;
  line-height: 1;
}

.StepperButtons__Button:disabled { opacity: .4; cursor: default; }
</style>
