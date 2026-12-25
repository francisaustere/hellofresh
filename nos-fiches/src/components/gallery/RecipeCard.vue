<template>
  <article class="RecipeCard relative flex flex-col overflow-hidden rounded-card bg-surface shadow-card">
    <SpriteImage
      class="aspect-[4/3] w-full"
      :cell="recipe.thumb" />

    <span
      v-if="isInBasket(recipe.id)"
      class="absolute top-2.5 left-2.5 rounded-full bg-hi px-2.5 py-[3px] text-xs font-bold text-hi-on">
      {{ t("cart.inCart") }}
    </span>

    <div class="grid flex-1 content-start gap-1.5 px-3.5 pt-2.5 pb-3.5">
      <div class="text-[13px] font-semibold text-muted">{{ season }}</div>
      <h3 class="text-lg leading-tight font-semibold">
        <button
          type="button"
          class="RecipeCard__Open text-left"
          @click="app.send({ type: 'OPEN_RECIPE', id: recipe.id })">
          <HighlightText
            :text="recipe.name"
            :words="words" />
        </button>
      </h3>
      <div class="text-sm leading-snug text-muted">
        <HighlightText
          :text="recipe.headline"
          :words="words" />
      </div>
      <div
        v-if="matchedIngredients.length"
        class="justify-self-start rounded-lg bg-hi-soft px-2 py-1 text-[13px] text-hi-ink">
        {{ t("gallery.contains", { list: matchedIngredients.slice(0, MAX_MATCHES).join(", ") }) }}
      </div>
      <div class="flex flex-wrap items-center gap-x-2 text-[13px] text-muted tabular-nums">
        <span v-if="recipe.totalTime">{{ t("units.minutes", { count: recipe.totalTime }) }}</span>
        <span v-if="recipe.kcal">{{ t("units.kcal", { count: Math.round(recipe.kcal) }) }}</span>
        <span
          v-for="tag in recipe.tags.slice(0, MAX_TAGS)"
          :key="tag">{{ tag }}</span>
      </div>
      <div><HeartBadge :level="recipe.heart.level" /></div>
      <div
        v-if="note.comment"
        class="RecipeCard__Note text-[13px] text-muted italic">{{ note.comment }}</div>
    </div>

    <div class="RecipeCard__Own grid gap-1 border-t border-line px-3.5 py-2">
      <StarRating
        :model-value="note.stars ?? 0"
        @update:model-value="saveNote(recipe.id, { stars: $event })" />
      <div class="flex flex-wrap items-center justify-between gap-x-2 text-[13px] text-muted tabular-nums">
        <FrequencyStars :recipe="recipe" />
        <span>{{ t("orders.count", { count: recipe.orders.count }) }}</span>
      </div>
      <div class="flex items-center justify-between gap-2 text-[13px] text-muted tabular-nums">
        {{ t("cooked.count", { count: note.cooked ?? 0 }) }}
        <StepperButtons
          :less-label="t('cooked.less', { name: recipe.name })"
          :more-label="t('cooked.more', { name: recipe.name })"
          :is-at-minimum="!note.cooked"
          @step="addCooked(recipe.id, $event)" />
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import FrequencyStars from "@/components/ui/FrequencyStars.vue";
import HeartBadge from "@/components/ui/HeartBadge.vue";
import HighlightText from "@/components/ui/HighlightText.vue";
import SpriteImage from "@/components/ui/SpriteImage.vue";
import StarRating from "@/components/ui/StarRating.vue";
import StepperButtons from "@/components/ui/StepperButtons.vue";
import { useAppActor } from "@/composables/useAppActor";
import { useBasket } from "@/composables/useBasket";
import { useNotes } from "@/composables/useNotes";
import { useSeasonLabel } from "@/composables/useSeasonLabel";
import type { Recipe } from "@/engine/recipe.schema";

const MAX_MATCHES = 3;
const MAX_TAGS = 2;

const props = defineProps<{ recipe: Recipe, words: string[], matchedIngredients: string[] }>();

const { t } = useI18n();
const app = useAppActor();
const { noteOf, saveNote, addCooked } = useNotes();
const { isInBasket } = useBasket();
const season = useSeasonLabel(() => props.recipe);

const note = computed(() => noteOf(props.recipe.id));
</script>

<style scoped>
.RecipeCard { transition: transform .18s ease; }
.RecipeCard:hover { transform: translateY(-2px); }

/* The title button covers the whole card; the parents' own controls sit above it. */
.RecipeCard__Open::after {
  content: "";
  position: absolute;
  inset: 0;
  cursor: pointer;
}

.RecipeCard__Own {
  position: relative;
  background: var(--surface);
}

.RecipeCard__Note {
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
</style>
