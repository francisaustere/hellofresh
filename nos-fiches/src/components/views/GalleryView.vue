<template>
  <div class="GalleryView pt-6 pb-12">
    <section class="grid gap-4">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <h1 class="text-[clamp(28px,4vw,40px)] leading-tight font-extrabold">
          {{ t("gallery.title", { count: visible.length }) }}
        </h1>
        <ImportForm v-if="hasProjectTools || account" />
      </div>
      <p class="max-w-[62ch] text-muted">{{ t("gallery.intro") }}</p>

      <div
        class="flex flex-wrap gap-2"
        role="group"
        :aria-label="t('gallery.filtersLabel')">
        <button
          v-for="filter in filters"
          :key="filter.id ?? 'all'"
          type="button"
          class="Chip"
          :aria-pressed="filter.id === tag"
          @click="app.send({ type: 'SET_TAG', tag: filter.id })">
          {{ filter.label }}
        </button>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
        <div class="text-sm text-muted tabular-nums">
          {{ words.length
            ? t("gallery.countForQuery", { count: results.length, query: query.trim() }, results.length)
            : t("gallery.count", { count: results.length }, results.length) }}
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="Chip"
            @click="cycleSort">
            <span class="text-muted">{{ t("gallery.sortLabel") }}</span> <b>{{ t(`gallery.sort.${sort}`) }}</b>
          </button>
          <button
            type="button"
            class="Chip"
            @click="cycleSeason">
            <span class="text-muted">{{ t("gallery.seasonLabel") }}</span> <b>{{ seasonLabel }}</b>
          </button>
          <button
            v-if="removed.length"
            type="button"
            class="Chip"
            :aria-expanded="isRemovedOpen"
            @click="isRemovedOpen = !isRemovedOpen">
            <span class="text-muted">{{ t("gallery.removedLabel") }}</span> <b class="tabular-nums">{{ removed.length }}</b>
          </button>
        </div>
      </div>

      <div
        v-if="isRemovedOpen && removed.length"
        class="grid gap-2 rounded-card bg-surface p-4 shadow-card">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-lg font-extrabold">{{ t("gallery.removed", { count: removed.length }) }}</h2>
          <button
            type="button"
            class="py-1.5 text-sm text-muted underline"
            @click="isRemovedOpen = false">{{ t("gallery.closeRemoved") }}</button>
        </div>
        <ul class="grid gap-1">
          <li
            v-for="recipe in removed"
            :key="recipe.id"
            class="flex items-center justify-between gap-3">
            {{ recipe.name }}
            <button
              type="button"
              class="Chip"
              @click="saveNote(recipe.id, { hidden: false })">{{ t("gallery.restore") }}</button>
          </li>
        </ul>
      </div>

      <div
        v-if="elsewhereCount"
        class="flex flex-wrap items-center gap-3 rounded-card bg-hi-soft px-4 py-2.5 text-hi-ink">
        {{ t("gallery.elsewhere", { count: elsewhereCount }, elsewhereCount) }}
        <button
          type="button"
          class="Btn"
          @click="setSeason('all')">{{ t("gallery.showElsewhere", elsewhereCount) }}</button>
      </div>
    </section>

    <section
      v-if="results.length"
      class="GalleryView__Grid grid pt-6">
      <RecipeCard
        v-for="result in results"
        :key="result.recipe.id"
        :recipe="result.recipe"
        :words="words"
        :matched-ingredients="result.ingredients" />
    </section>
    <p
      v-else
      class="py-16 text-center text-muted">{{ emptyMessage }}</p>

    <details class="mt-10 max-w-[62ch] border-t border-line pt-5 text-sm text-muted">
      <summary class="cursor-pointer font-semibold text-ink">{{ t("about.title") }}</summary>
      <p class="mt-2">{{ t("about.method") }}</p>
      <p class="mt-2">{{ t("about.disclaimer") }}</p>
    </details>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useSelector } from "@xstate/vue";
import ImportForm from "@/components/gallery/ImportForm.vue";
import RecipeCard from "@/components/gallery/RecipeCard.vue";
import { useAisles } from "@/composables/useAisles";
import { useAppActor, useCatalog } from "@/composables/useAppActor";
import { useGalleryPreferences } from "@/composables/useGalleryPreferences";
import { useNotes } from "@/composables/useNotes";
import { useAccount } from "@/composables/useSavedData";
import { hasProjectTools } from "@/core/projectTools";
import type { Recipe } from "@/engine/recipe.schema";
import { matchRecipe } from "@/engine/search.utils";
import { matchesSeason } from "@/engine/season.utils";
import { sortRecipes } from "@/engine/sort.utils";
import { splitWords } from "@/engine/text.utils";

const TOP_TAGS = 6;
// HelloFresh marketing tags that do not help choosing a dish
const HIDDEN_TAGS = /co2|moins de/i;

const HEART_FILTERS: Record<string, (recipe: Recipe) => boolean> = {
  heartFriendly: (recipe) => recipe.heart.level === "green",
  toAdjust: (recipe) => recipe.heart.level === "orange" || recipe.heart.level === "red",
};

const { t } = useI18n();
const account = useAccount();
const app = useAppActor();
const catalog = useCatalog();
const { notes, isHidden, saveNote } = useNotes();
const { seasonsOf } = useAisles();
const { season, sort, setSeason, cycleSeason, cycleSort } = useGalleryPreferences();

const query = useSelector(app, (snapshot) => snapshot.context.query);
const tag = useSelector(app, (snapshot) => snapshot.context.tag);
const isSheetOpen = useSelector(app, (snapshot) => snapshot.matches({ ready: { sheet: "open" } }));

const isRemovedOpen = ref(false);
// The order follows the notes as they were at the last search, so a card does not run away while its − / + are tapped.
const sortingNotes = shallowRef(notes.value);

const words = computed(() => splitWords(query.value));
const visible = computed(() => catalog.value.recipes.filter((recipe) => !isHidden(recipe.id)));
const removed = computed(() => catalog.value.recipes.filter((recipe) => isHidden(recipe.id)));
const seasonLabel = computed(() => (season.value === "all" || season.value === "multi" ? t(`season.${season.value}`) : season.value));

const matches = computed(() => new Map(visible.value.flatMap((recipe) => {
  const { isMatch, ingredients } = matchRecipe(recipe, words.value);
  return isMatch ? [[recipe, ingredients] as const] : [];
})));
const isInSeason = (recipe: Recipe): boolean => matchesSeason(seasonsOf(recipe), season.value);
const hasTag = (recipe: Recipe): boolean => {
  if (!tag.value) return true;
  return HEART_FILTERS[tag.value]?.(recipe) ?? recipe.tags.includes(tag.value);
};

const tagged = computed(() => [...matches.value.keys()].filter(hasTag));
const results = computed(() => sortRecipes(tagged.value.filter(isInSeason), sort.value, (id) => sortingNotes.value[id] ?? {})
  .map((recipe) => ({ recipe, ingredients: matches.value.get(recipe) ?? [] })));
/** Recipes found by the search but put aside by the season. */
const elsewhereCount = computed(() => (words.value.length ? tagged.value.length - results.value.length : 0));

const emptyMessage = computed(() => {
  if (!words.value.length) return t("gallery.emptyFilter");
  return t(elsewhereCount.value ? "gallery.noMatchInSeason" : "gallery.noMatch", { query: query.value.trim() });
});

const topTags = computed(() => {
  const counts = new Map<string, number>();
  for (const name of visible.value.flatMap((recipe) => recipe.tags)) {
    if (!HIDDEN_TAGS.test(name)) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, TOP_TAGS).map(([name]) => name);
});

const filters = computed(() => {
  const inSeason = [...matches.value.keys()].filter(isInSeason);
  const countOf = (id: string): number => inSeason.filter(HEART_FILTERS[id]!).length;
  return [
    { id: null, label: t("gallery.filter.all") },
    { id: "heartFriendly", label: t("gallery.filter.heart", { count: countOf("heartFriendly") }) },
    { id: "toAdjust", label: t("gallery.filter.adjust", { count: countOf("toAdjust") }) },
    ...topTags.value.map((name) => ({ id: name, label: name })),
  ];
});

watch([query, tag, season, sort, isSheetOpen], () => {
  sortingNotes.value = notes.value;
});
</script>

<style scoped>
.GalleryView__Grid {
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr));
  gap: 1.5rem;
}
</style>
