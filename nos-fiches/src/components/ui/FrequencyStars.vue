<template>
  <div
    class="FrequencyStars flex items-center gap-1.5 text-sm"
    role="img"
    :aria-label="t('frequency.value', { stars })">
    <span class="font-semibold">{{ t("frequency.label") }}</span>
    <span>
      <span
        v-for="star in MAX_STARS"
        :key="star"
        :class="star <= stars ? 'text-hi' : 'text-line'">{{ t("rating.glyph") }}</span>
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useNotes } from "@/composables/useNotes";
import { frequencyStars, MAX_STARS, timesMade } from "@/engine/frequency.utils";
import type { Recipe } from "@/engine/recipe.schema";

const props = defineProps<{ recipe: Recipe }>();

const { t } = useI18n();
const { noteOf } = useNotes();

const stars = computed(() => frequencyStars(timesMade(props.recipe, noteOf(props.recipe.id).cooked ?? 0)));
</script>
