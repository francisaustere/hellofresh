<template>
  <div
    class="StarRating flex items-center justify-between gap-2"
    role="group"
    :aria-label="t('rating.label')">
    <span class="text-sm font-semibold">{{ t("rating.label") }}</span>
    <span class="flex">
      <button
        v-for="star in MAX_STARS"
        :key="star"
        type="button"
        class="grid h-10 w-8 place-items-center text-xl leading-none"
        :class="star <= stars ? 'text-hi' : 'text-line'"
        :aria-label="star === stars ? t('rating.clear') : t('rating.star', { count: star }, star)"
        :aria-pressed="star <= stars"
        @click="stars = star === stars ? 0 : star">{{ t("rating.glyph") }}</button>
    </span>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { MAX_STARS } from "@/engine/frequency.utils";

// Tapping the current star again removes the rating (0).
const stars = defineModel<number>({ required: true });

const { t } = useI18n();
</script>
