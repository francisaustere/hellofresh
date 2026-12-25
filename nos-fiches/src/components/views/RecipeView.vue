<template>
  <article v-if="resolvedRecipe" class="RecipeView pt-4 pb-16">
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
          :cell="resolvedRecipe.hero"
          :label="resolvedRecipe.name" />

        <!-- Saison dynamique et lien externe -->
        <div class="flex items-center justify-between px-1 text-sm text-muted">
          <span class="font-bold text-black">{{ computedSeason }}</span>
          <div>
            <a
              v-if="resolvedRecipe.url"
              class="hover:underline"
              :href="resolvedRecipe.url"
              target="_blank"
              rel="noopener">{{ t("recipe.external") }}</a>
            <span v-else>{{ resolvedRecipe.source ?? t("recipe.paper") }}</span>
          </div>
        </div>
      </div>

      <div class="grid min-w-0 gap-4">
        <div>
          <div class="mb-1.5">
            <OrderLine
              :stars="resolvedRecipe.orders.stars"
              :count="resolvedRecipe.orders.count" />
          </div>
          <div class="mb-2 flex items-center gap-2 text-sm">
            <span class="text-muted">Ma note :</span>
            <div
              class="inline-flex items-center gap-0.5"
              role="group"
              aria-label="Attribuer une note de 1 à 5 étoiles">
              <button
                v-for="n in 5"
                :key="n"
                type="button"
                class="cursor-pointer px-0.5 text-base leading-none transition-transform active:scale-95"
                :class="userStars >= n ? 'text-amber-500' : 'text-muted/40 hover:text-amber-400'"
                :aria-pressed="userStars >= n"
                :aria-label="`${n} étoile${n > 1 ? 's' : ''}`"
                @click="setUserStars(n)">
                ★
              </button>
            </div>
          </div>
          <h1 class="text-[clamp(28px,4vw,44px)] leading-[1.05] font-extrabold">{{ resolvedRecipe.name }}</h1>
          <div class="mt-1.5 text-lg text-muted">{{ resolvedRecipe.headline }}</div>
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
              :class="{ 'Btn--on': isInCart(resolvedRecipe.id) }"
              @click="handleToggleCart(resolvedRecipe)">
              {{ isInCart(resolvedRecipe.id) ? t("cart.inCart") : t("cart.add") }}
            </button>
          </div>
        </div>
      </div>
    </section>

    <HeartPanel :heart="resolvedRecipe.heart" />

    <NotePanel
      :key="resolvedRecipe.id"
      :recipe-id="resolvedRecipe.id"
      @hide="hideRecipe" />

    <div class="RecipeView__Columns grid items-start gap-8">
      <IngredientPanel
        :recipe="resolvedRecipe"
        :shared-keys="sharedKeys" />
      <StepList :recipe="resolvedRecipe" />
    </div>

    <RelatedSection :overlaps="related" />
  </article>
  <div v-else class="py-16 text-center text-muted">
    Chargement de la recette ou identifiant introuvable...
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useSelector } from "@xstate/vue";
import { useLocalStorage, useStorage } from "@vueuse/core";
import SpriteImage from "@/components/ui/SpriteImage.vue";
import OrderLine from "@/components/ui/OrderLine.vue";
import HeartPanel from "@/components/recipe/HeartPanel.vue";
import NotePanel from "@/components/recipe/NotePanel.vue";
import IngredientPanel from "@/components/recipe/IngredientPanel.vue";
import StepList from "@/components/recipe/StepList.vue";
import RelatedSection from "@/components/recipe/RelatedSection.vue";
import { useAppActor, useCatalog } from "@/composables/useAppActor";
import { useNotes } from "@/composables/useNotes";
import { usePreferences } from "@/composables/usePreferences";
import { useToast } from "@/composables/useToast";
import type { Recipe } from "@/engine/recipe.schema";
import { DEFAULT_SERVINGS, resolveServings } from "@/engine/quantity.utils";
import { getResolvedSeason } from "@/engine/season.utils";

const RELATED_LIMIT = 6;

const props = defineProps<{ recipe?: Recipe }>();

const { t } = useI18n();
const app = useAppActor();
const catalog = useCatalog();
const { isHidden, saveNote, notes } = useNotes();
const prefs = usePreferences();
const { servings, isInCart, toggleCart, removeFromCart } = prefs;
const { showToast } = useToast();

const lastOpenedId = useStorage<string>("last-opened-recipe-id", "");
const starOverrides = useStorage<Record<string, number>>("recipe-star-overrides", {});
const cartServingsStorage = useLocalStorage<Record<string, number>>("cartServings", {});

const xstateRecipeId = useSelector(app, (snapshot) => {
  const ctx = snapshot.context as any;
  return ctx.recipeId || ctx.id;
});

const resolvedRecipe = computed(() => {
  if (props.recipe && props.recipe.id) return props.recipe;

  const currentId = xstateRecipeId.value || lastOpenedId.value;
  if (!currentId) return null;

  return catalog.value.recipes.find((r) => r.id === currentId || String(r.id) === String(currentId)) || null;
});

watch(
  () => resolvedRecipe.value?.id,
  (id) => {
    if (!id) return;
    servings.value = DEFAULT_SERVINGS;
  },
  { immediate: true },
);

watch(servings, (nextServings) => {
  const recipe = resolvedRecipe.value;
  if (!recipe || !isInCart(recipe.id)) return;
  const resolvedCount = resolveServings(recipe, nextServings);
  if (typeof prefs.setCartRecipeServings === "function") {
    prefs.setCartRecipeServings(recipe.id, resolvedCount);
  }
  cartServingsStorage.value = {
    ...cartServingsStorage.value,
    [recipe.id]: resolvedCount,
  };
});

function handleToggleCart(recipe: Recipe): void {
  const wasInCart = isInCart(recipe.id);
  const chosenCount = resolveServings(recipe, servings.value);

  if (wasInCart) {
    toggleCart(recipe.id);
    const copy = { ...cartServingsStorage.value };
    delete copy[recipe.id];
    cartServingsStorage.value = copy;
  } else {
    toggleCart(recipe.id, chosenCount);
    if (typeof prefs.setCartRecipeServings === "function") {
      prefs.setCartRecipeServings(recipe.id, chosenCount);
    }
    cartServingsStorage.value = {
      ...cartServingsStorage.value,
      [recipe.id]: chosenCount,
    };
  }
}

const userStars = computed<number>(() => {
  const id = resolvedRecipe.value?.id;
  if (!id) return 0;
  return starOverrides.value[id] ?? notes.value[id]?.stars ?? 0;
});

function setUserStars(value: number): void {
  const id = resolvedRecipe.value?.id;
  if (!id) return;
  const nextValue = userStars.value === value ? 0 : value;
  starOverrides.value = {
    ...starOverrides.value,
    [id]: nextValue,
  };
  saveNote(id, { stars: nextValue });
}

const computedSeason = computed(() => {
  const recipe = resolvedRecipe.value;
  if (!recipe) return "";
  return getResolvedSeason(recipe);
});

const facts = computed(() => {
  const recipe = resolvedRecipe.value;
  if (!recipe) return [];
  const { totalTime, prepTime, difficulty, kcal } = recipe;
  const list: { value: string, label: string }[] = [];
  if (totalTime) list.push({ value: t("units.minutes", { count: totalTime }), label: t("recipe.fact.total") });
  if (prepTime) list.push({ value: t("units.minutes", { count: prepTime }), label: t("recipe.fact.prep") });
  if (difficulty) list.push({ value: t(`recipe.difficulty.${difficulty}`), label: t("recipe.fact.difficulty") });
  if (kcal) list.push({ value: String(kcal), label: t("recipe.fact.kcal") });
  return list;
});

const related = computed(() => {
  const recipe = resolvedRecipe.value;
  if (!recipe) return [];
  return catalog.value.related(
    catalog.value.keysOf(recipe),
    (r) => r.id === recipe.id || isHidden(r.id),
    RELATED_LIMIT,
  );
});

const sharedKeys = computed(() => new Set(related.value.flatMap((overlap) => overlap.shared)));

function hideRecipe(): void {
  const recipe = resolvedRecipe.value;
  if (!recipe) return;
  const id = recipe.id;
  saveNote(id, { hidden: true });
  removeFromCart(id);
  const copy = { ...cartServingsStorage.value };
  delete copy[id];
  cartServingsStorage.value = copy;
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