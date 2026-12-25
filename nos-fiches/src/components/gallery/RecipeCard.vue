<template>
  <div
    class="RecipeCard relative flex flex-col overflow-hidden rounded-card bg-surface text-left shadow-card cursor-pointer group"
    @click="openRecipe">
    
    <SpriteImage
      class="aspect-[4/3] w-full"
      :cell="recipe.thumb" />
    
    <!-- Ligne de la saison (à gauche) et Note Perso interactive avec étoiles (à droite) -->
    <div class="flex items-center justify-between px-3.5 pt-2.5 text-xs">
      <span class="font-bold text-black">{{ computedSeason }}</span>
      
      <!-- Bloc Note Perso et étoiles interactives -->
      <div class="flex items-center gap-1.5 text-muted" role="group" aria-label="Vos étoiles personnelles" @click.stop>
        <span 
          class="font-semibold text-text cursor-pointer hover:underline" 
          title="Cliquer pour réinitialiser la note à 0" 
          @click="clearUserStars">Note Perso:</span>
        <div class="flex items-center gap-0.5">
          <button
            v-for="starIndex in 5"
            :key="starIndex"
            type="button"
            class="cursor-pointer transition-transform duration-150 inline-block focus:outline-none"
            :class="{
              'text-amber-500': starIndex <= userStars,
              'text-gray-300': starIndex > userStars,
              'scale-125 font-bold': starIndex === userStars
            }"
            :title="`Noter ${starIndex} sur 5`"
            @click="setUserStars(starIndex)">
            ★
          </button>
        </div>
      </div>
    </div>

    <span
      v-if="isInCart(recipe.id)"
      class="absolute top-2.5 left-2.5 rounded-full bg-hi px-2.5 py-[3px] text-xs font-bold text-hi-on">
      {{ t("cart.inCart") }}
    </span>

    <div class="grid flex-1 content-start gap-1.5 px-3.5 pt-1.5 pb-3.5">
      <OrderLine
        :stars="frequencyStars"
        :count="totalActivityCount" />

      <!-- Ligne unique regroupant "commandée X fois" et "reproduite X fois avec les boutons +/-" -->
      <div class="flex items-center justify-between text-xs text-muted tabular-nums pt-0.5">
        <span>commandée {{ recipe.orders.count }} fois</span>
        <div class="flex items-center gap-2">
          <span>reproduite {{ currentCookedCount }} fois</span>
          <div class="flex items-center gap-1" @click.stop>
            <span
              role="button"
              tabindex="0"
              class="px-1.5 py-0.5 bg-chip hover:bg-surface border border-line rounded text-[11px] font-bold cursor-pointer text-text select-none transition"
              title="Diminuer"
              @click="decrementCooked">-</span>
            <span
              role="button"
              tabindex="0"
              class="px-1.5 py-0.5 bg-chip hover:bg-surface border border-line rounded text-[11px] font-bold cursor-pointer text-text select-none transition"
              title="Augmenter"
              @click="incrementCooked">+</span>
          </div>
        </div>
      </div>

      <h3 class="text-lg leading-tight font-semibold">
        <HighlightText
          :text="recipe.name"
          :words="words" />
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
      <div class="flex items-center gap-1 text-[13px] text-muted tabular-nums">
        <span v-if="recipe.totalTime">{{ t("units.minutes", { count: recipe.totalTime }) }}</span>
        <span v-if="recipe.kcal">{{ t("units.kcal", { count: recipe.kcal }) }}</span>
        <span
          v-for="tag in recipe.tags.slice(0, MAX_TAGS)"
          :key="tag">{{ tag }}</span>
      </div>
      <div><HeartBadge :level="recipe.heart.level" /></div>
      <div
        v-if="comment"
        class="RecipeCard__Note text-[13px] text-muted italic">{{ comment }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useStorage } from "@vueuse/core";
import SpriteImage from "@/components/ui/SpriteImage.vue";
import OrderLine from "@/components/ui/OrderLine.vue";
import HeartBadge from "@/components/ui/HeartBadge.vue";
import HighlightText from "@/components/ui/HighlightText.vue";
import { useAppActor } from "@/composables/useAppActor";
import { useNotes } from "@/composables/useNotes";
import { usePreferences } from "@/composables/usePreferences";
import { getResolvedSeason } from "@/engine/season.utils";
import type { Recipe } from "@/engine/recipe.schema";

const MAX_MATCHES = 3;
const MAX_TAGS = 2;

const props = defineProps<{ recipe: Recipe, words: string[], matchedIngredients: string[] }>();

const { t } = useI18n();
const app = useAppActor();
const { noteOf, notes, saveNote } = useNotes();
const { isInCart, storeMapping } = usePreferences();

const cookedOverrides = useStorage<Record<string, number>>("recipe-cooked-overrides", {});
const starOverrides = useStorage<Record<string, number>>("recipe-star-overrides", {});
const lastOpenedId = useStorage<string>("last-opened-recipe-id", "");

const userStars = computed(() => {
  return starOverrides.value[props.recipe.id] 
    ?? notes.value[props.recipe.id]?.stars 
    ?? 0;
});

function setUserStars(rating: number) {
  starOverrides.value[props.recipe.id] = rating;
  const currentNote = notes.value[props.recipe.id] || {};
  saveNote(props.recipe.id, { ...currentNote, stars: rating });
}

function clearUserStars() {
  starOverrides.value[props.recipe.id] = 0;
  const currentNote = notes.value[props.recipe.id] || {};
  saveNote(props.recipe.id, { ...currentNote, stars: 0 });
}

const currentCookedCount = computed(() => {
  return cookedOverrides.value[props.recipe.id] 
    ?? notes.value[props.recipe.id]?.cooked 
    ?? (props.recipe.orders as { cooked?: number } | undefined)?.cooked 
    ?? 0;
});

const totalActivityCount = computed(() => {
  const ordered = props.recipe.orders?.count ?? 0;
  return Math.max(0, ordered + currentCookedCount.value);
});

const frequencyStars = computed(() => {
  const total = totalActivityCount.value;
  if (total <= 0) return 0;
  if (total === 1) return 1;
  if (total <= 3) return 2;
  if (total <= 5) return 3;
  if (total <= 8) return 4;
  return 5;
});

function incrementCooked() {
  const nextVal = currentCookedCount.value + 1;
  cookedOverrides.value[props.recipe.id] = nextVal;
  const currentNote = notes.value[props.recipe.id] || {};
  saveNote(props.recipe.id, { ...currentNote, cooked: nextVal });
}

function decrementCooked() {
  const current = currentCookedCount.value;
  if (current <= 0) return;
  const nextVal = current - 1;
  cookedOverrides.value[props.recipe.id] = nextVal;
  const currentNote = notes.value[props.recipe.id] || {};
  saveNote(props.recipe.id, { ...currentNote, cooked: nextVal });
}

function openRecipe() {
  lastOpenedId.value = props.recipe.id;
  app.send({ type: 'OPEN_RECIPE', id: props.recipe.id, recipeId: props.recipe.id });
}

const computedSeason = computed(() => {
  void storeMapping.value;
  return getResolvedSeason(props.recipe);
});

const comment = computed(() => noteOf(props.recipe.id).comment);
</script>

<style scoped>
.RecipeCard {
  transition: transform .18s ease;
}

.RecipeCard:hover {
  transform: translateY(-2px);
}

.RecipeCard__Note {
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
</style>