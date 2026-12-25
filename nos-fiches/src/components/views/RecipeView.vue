<template>
  <article class="RecipeView pt-4 pb-16">
    <button
      type="button"
      class="inline-flex items-center gap-1.5 py-1.5 font-semibold text-muted cursor-pointer"
      @click="app.send({ type: 'GO_HOME' })">
      {{ t("recipe.back") }}
    </button>

    <section class="RecipeView__Hero grid items-end gap-6 pt-3 pb-6">
      <div class="grid gap-2">
        <SpriteImage
          class="aspect-[3/2] w-full rounded-card"
          :cell="recipe.hero"
          :label="recipe.name" />

        <div class="flex items-center justify-between gap-3 px-1 text-sm text-muted">
          <span class="font-semibold">{{ season }}</span>
          <a
            v-if="recipe.url"
            class="underline"
            :href="recipe.url"
            target="_blank"
            rel="noopener">{{ t("recipe.external") }}</a>
          <span v-else>{{ recipe.source ?? t("recipe.paper") }}</span>
        </div>
      </div>

      <div class="grid min-w-0 gap-4">
        <div>
          <h1 class="text-[clamp(28px,4vw,44px)] leading-[1.05] font-extrabold">{{ recipe.name }}</h1>
          <div class="mt-1.5 text-lg text-muted">{{ recipe.headline }}</div>
        </div>
        <div class="flex flex-wrap items-center gap-x-6 gap-y-1">
          <StarRating
            :model-value="noteOf(recipe.id).stars ?? 0"
            @update:model-value="saveNote(recipe.id, { stars: $event })" />
          <FrequencyStars :recipe="recipe" />
        </div>
        <div class="flex flex-wrap gap-2">
          <div
            v-for="fact in facts"
            :key="fact.label"
            class="min-w-[84px] rounded-[10px] bg-chip px-3 py-2">
            <b class="block text-lg tabular-nums">{{ fact.value }}</b>
            <small class="text-xs text-muted">{{ fact.label }}</small>
          </div>
          <div class="flex flex-wrap gap-2.5">
            <button
              type="button"
              class="Btn"
              @click="app.send({ type: 'START_COOK' })">
              {{ t("recipe.cook") }}
            </button>
            <button
              type="button"
              class="Btn Btn--ghost"
              :class="{ 'Btn--on': isInBasket(recipe.id) }"
              @click="toggleBasket">
              {{ isInBasket(recipe.id) ? t("cart.inCart") : t("cart.add") }}
            </button>
          </div>
        </div>
      </div>
    </section>

    <HeartPanel :heart="recipe.heart" />

    <NotePanel
      :key="recipe.id"
      :recipe-id="recipe.id"
      @hide="hideRecipe" />

    <div class="RecipeView__Columns grid items-start gap-8">
      <IngredientPanel
        v-model:servings="servings"
        :recipe="recipe"
        :shared-keys="sharedKeys" />
      <StepList :recipe="recipe" />
    </div>

    <RelatedSection :overlaps="related" />
  </article>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import HeartPanel from "@/components/recipe/HeartPanel.vue";
import IngredientPanel from "@/components/recipe/IngredientPanel.vue";
import NotePanel from "@/components/recipe/NotePanel.vue";
import RelatedSection from "@/components/recipe/RelatedSection.vue";
import StepList from "@/components/recipe/StepList.vue";
import FrequencyStars from "@/components/ui/FrequencyStars.vue";
import SpriteImage from "@/components/ui/SpriteImage.vue";
import StarRating from "@/components/ui/StarRating.vue";
import { useAppActor, useCatalog } from "@/composables/useAppActor";
import { useBasket } from "@/composables/useBasket";
import { useNotes } from "@/composables/useNotes";
import { useSeasonLabel } from "@/composables/useSeasonLabel";
import { useToast } from "@/composables/useToast";
import { DEFAULT_SERVINGS, resolveServings } from "@/engine/quantity.utils";
import type { Recipe } from "@/engine/recipe.schema";

const RELATED_LIMIT = 6;

const props = defineProps<{ recipe: Recipe }>();

const { t } = useI18n();
const app = useAppActor();
const catalog = useCatalog();
const { isHidden, noteOf, saveNote } = useNotes();
const { isInBasket, servingsOf, setServings, add, remove } = useBasket();
const { showToast } = useToast();
const season = useSeasonLabel(() => props.recipe);

// Servings being read, for a recipe that is not in the basket
const readServings = ref(DEFAULT_SERVINGS);
const servings = computed({
  get: () => (isInBasket(props.recipe.id) ? servingsOf(props.recipe) : resolveServings(props.recipe, readServings.value)),
  set: (count: number) => {
    readServings.value = count;
    if (isInBasket(props.recipe.id)) setServings(props.recipe, count);
  },
});

const facts = computed(() => {
  const { totalTime, prepTime, difficulty, kcal } = props.recipe;
  const list: { value: string, label: string }[] = [];
  if (totalTime) list.push({ value: t("units.minutes", { count: totalTime }), label: t("recipe.fact.total") });
  if (prepTime) list.push({ value: t("units.minutes", { count: prepTime }), label: t("recipe.fact.prep") });
  if (difficulty) list.push({ value: t(`recipe.difficulty.${difficulty}`), label: t("recipe.fact.difficulty") });
  if (kcal) list.push({ value: String(Math.round(kcal)), label: t("recipe.fact.kcal") });
  return list;
});

const related = computed(() => catalog.value.related(
  catalog.value.keysOf(props.recipe),
  (other) => other.id === props.recipe.id || isHidden(other.id),
  RELATED_LIMIT,
));
const sharedKeys = computed(() => new Set(related.value.flatMap((overlap) => overlap.shared)));

watch(() => props.recipe.id, () => {
  readServings.value = DEFAULT_SERVINGS;
});

function toggleBasket(): void {
  const { recipe } = props;
  // Keeps the servings on screen when the recipe leaves the basket
  readServings.value = servings.value;
  if (isInBasket(recipe.id)) remove(recipe.id);
  else add(recipe, servings.value);
}

function hideRecipe(): void {
  const { id } = props.recipe;
  saveNote(id, { hidden: true });
  remove(id);
  showToast(t("note.hidden"), () => saveNote(id, { hidden: false }));
  app.send({ type: "GO_HOME" });
}
</script>

<style scoped>
.RecipeView__Hero { grid-template-columns: 1.1fr 1fr; }
.RecipeView__Columns { grid-template-columns: minmax(260px, 340px) 1fr; }

@media (max-width: 860px) {
  .RecipeView__Columns { grid-template-columns: 1fr; }
}

@media (max-width: 760px) {
  .RecipeView__Hero { grid-template-columns: 1fr; }
}
</style>
