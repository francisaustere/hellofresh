<template>
  <div class="GalleryView max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
    <!-- En-tête de la galerie -->
    <section class="grid gap-4 pb-4">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight">
          {{ t("gallery.title", { count: visible.length }) }}
        </h1>

        <!-- Import rapide par lien ou fichier HTML local aligné à droite du titre -->
        <form
          class="flex flex-wrap items-center gap-2"
          @submit.prevent="handleImportRecipe">
          <input
            v-model="importUrl"
            type="text"
            required
            placeholder="Lien HelloFresh ou chemin .html local..."
            class="px-3 py-2 text-xs sm:text-sm rounded-xl bg-surface border border-line text-text min-w-[240px] sm:min-w-[300px]"
            :disabled="isImporting" />
          <button
            type="submit"
            class="px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-chip border border-line shadow-xs transition hover:bg-surface active:scale-95 disabled:opacity-50"
            :disabled="isImporting">
            {{ isImporting ? "Import..." : "Importer une recette" }}
          </button>
        </form>
      </div>

      <p class="text-sm sm:text-base text-muted max-w-2xl">{{ t("gallery.intro") }}</p>

      <p
        v-if="importFeedback"
        class="text-xs sm:text-sm font-medium"
        :class="importError ? 'text-red-600' : 'text-green-700'">
        {{ importFeedback }}
      </p>

      <!-- Filtres par tags -->
      <div
        class="flex flex-wrap gap-2 pt-2"
        role="group"
        :aria-label="t('gallery.filtersLabel')">
        <button
          v-for="filter in filters"
          :key="filter.id ?? 'all'"
          type="button"
          class="Chip px-3 py-1.5 text-xs sm:text-sm font-medium rounded-full transition-all"
          :aria-pressed="filter.id === tag"
          @click="app.send({ type: 'SET_TAG', tag: filter.id })">
          {{ filter.label }}
        </button>
      </div>

      <!-- Barre d'outils secondaire -->
      <div class="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-line mt-2">
        <div class="text-sm text-muted tabular-nums">
          {{ t("gallery.count", { count: results.length }, results.length) }}
          <template v-if="words.length"> pour « <span class="font-medium text-text">{{ query.trim() }}</span> »</template>
        </div>

        <!-- Contrôles de tri cyclique, de saison et recettes masquées groupés -->
        <div class="flex flex-wrap items-center gap-3">
          <!-- Bouton de tri cyclique -->
          <button
            type="button"
            class="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-chip border border-line shadow-xs transition hover:bg-surface active:scale-95"
            @click="cycleSortCriteria">
            <span class="text-muted font-normal">Afficher :</span>
            <span class="font-bold text-text">{{ currentSortLabel }}</span>
          </button>

          <!-- Sélecteur de saison -->
          <button
            type="button"
            class="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-chip border border-line shadow-xs transition hover:bg-surface active:scale-95"
            @click="cycleSeason">
            <span class="text-muted font-normal">Saison :</span>
            <span class="font-bold text-text">{{ activeSeason }}</span>
          </button>

          <!-- Bouton afficher / masquer la liste des recettes masquées -->
          <button
            v-if="removed.length"
            type="button"
            class="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-chip border border-line shadow-xs transition hover:bg-surface active:scale-95"
            :aria-expanded="showHiddenList"
            @click="showHiddenList = !showHiddenList">
            <span class="text-muted font-normal">Masquées :</span>
            <span class="font-bold text-text tabular-nums">{{ removed.length }}</span>
          </button>
        </div>
      </div>

      <!-- Liste des recettes masquées accessible via le bouton -->
      <div
        v-if="showHiddenList && removed.length"
        class="grid gap-2 p-4 rounded-xl bg-surface border border-line">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-sm font-bold text-text">
            {{ t("gallery.removed", { count: removed.length }) }}
          </h2>
          <button
            type="button"
            class="text-xs font-semibold text-muted hover:text-text"
            @click="showHiddenList = false">
            Fermer
          </button>
        </div>
        <ul class="grid gap-2">
          <li
            v-for="recipe in removed"
            :key="recipe.id"
            class="flex items-center justify-between gap-3 bg-chip/30 px-3 py-2 rounded-lg border border-line">
            <span class="text-sm font-medium">{{ recipe.name }}</span>
            <button
              type="button"
              class="Btn Btn--ghost text-xs px-2.5 py-1"
              @click="saveNote(recipe.id, { hidden: false })">
              {{ t("gallery.restore") }}
            </button>
          </li>
        </ul>
      </div>
    </section>

    <!-- Grille des recettes -->
    <section
      v-if="results.length"
      class="GalleryView__Grid grid pt-4 pb-12">
      <RecipeCard
        v-for="result in results"
        :key="`${result.recipe.id}-${result.totalActivity}-${result.computedStars}-${activeSeason}`"
        :recipe="result.recipe"
        :words="words"
        :matched-ingredients="result.ingredients" />
    </section>

    <!-- État vide -->
    <p
      v-else
      class="py-16 text-center text-muted text-sm">
      {{ words.length ? t("gallery.noMatch", { query: query.trim() }) : t("gallery.emptyFilter") }}
    </p>

    <!-- Section À propos -->
    <details class="grid max-w-2xl gap-2 pt-6 pb-8 text-sm text-muted border-t border-line mt-8">
      <summary class="cursor-pointer font-semibold text-text hover:underline">{{ t("about.title") }}</summary>
      <p class="mt-2">{{ t("about.method") }}</p>
      <p class="mt-2">{{ t("about.disclaimer") }}</p>
    </details>

    <!-- Section Recettes masquées -->
    <details
      v-if="removed.length"
      class="grid gap-2 pb-12 border-t border-line pt-4">
      <summary class="cursor-pointer font-semibold text-muted hover:text-text">
        {{ t("gallery.removed", { count: removed.length }) }}
      </summary>
      <ul class="mt-2 grid gap-2">
        <li
          v-for="recipe in removed"
          :key="recipe.id"
          class="flex items-center justify-between gap-3 bg-chip/30 px-3 py-2 rounded-lg border border-line">
          <span class="text-sm font-medium">{{ recipe.name }}</span>
          <button
            type="button"
            class="Btn Btn--ghost text-xs px-2.5 py-1"
            @click="saveNote(recipe.id, { hidden: false })">
            {{ t("gallery.restore") }}
          </button>
        </li>
      </ul>
    </details>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import { useI18n } from "vue-i18n";
import { useSelector } from "@xstate/vue";
import { useStorage } from "@vueuse/core";
import RecipeCard from "@/components/gallery/RecipeCard.vue";
import { useAppActor, useCatalog } from "@/composables/useAppActor";
import { useNotes } from "@/composables/useNotes";
import { usePreferences } from "@/composables/usePreferences";
import type { Recipe } from "@/engine/recipe.schema";
import { matchRecipe } from "@/engine/search.utils";
import { splitWords } from "@/engine/text.utils";
import { getCurrentSeason, getResolvedSeasons, type SeasonName } from "@/engine/season.utils";

const TOP_TAGS = 6;

type SortCriteria = "max_auto_or_user" | "max_auto" | "max_user" | "fastest";
type SpecialFilter = "heartFriendly" | "toAdjust";

const SPECIAL_FILTERS: Record<SpecialFilter, (recipe: Recipe) => boolean> = {
  heartFriendly: (recipe) => recipe.heart.level === "green",
  toAdjust: (recipe) => recipe.heart.level === "orange" || recipe.heart.level === "red",
};

const { t } = useI18n();
const app = useAppActor();
const catalog = useCatalog();
const { isHidden, saveNote, notes } = useNotes();
const { seasonIndex, storeMapping } = usePreferences();

const showHiddenList = ref(false);
const importUrl = ref("");
const isImporting = ref(false);
const importFeedback = ref("");
const importError = ref(false);

async function handleImportRecipe() {
  const targetUrl = importUrl.value.trim();
  if (!targetUrl || isImporting.value) return;

  isImporting.value = true;
  importFeedback.value = "Envoi de la requête...";
  importError.value = false;

  try {
    const response = await fetch("/api/import-recipe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: targetUrl }),
    });
    const rawText = await response.text();
    let data: any = null;
    try {
      data = JSON.parse(rawText);
    } catch {
      throw new Error(`HTTP ${response.status} : ${rawText.slice(0, 200) || "réponse vide"}`);
    }
    if (!response.ok || !data?.ok) {
      throw new Error(data?.error || `HTTP ${response.status} : import impossible.`);
    }
    importUrl.value = "";
    importFeedback.value = `OK : ${data.recipe?.name ?? targetUrl} (image locale : ${data.recipe?.imageStored ? "oui" : "non"})`;
    setTimeout(() => {
      window.location.reload();
    }, 600);
  } catch (err) {
    importError.value = true;
    importFeedback.value = err instanceof Error ? err.message : String(err);
  } finally {
    isImporting.value = false;
  }
}

const cookedOverrides = useStorage<Record<string, number>>("recipe-cooked-overrides", {});
const starOverrides = useStorage<Record<string, number>>("recipe-star-overrides", {});
const sortCriteria = useStorage<SortCriteria>("gallery-sort-criteria", "max_auto");

const sortLabels: Record<SortCriteria, string> = {
  max_auto_or_user: "Ordre Alphabétique",
  max_auto: "Fréquence",
  max_user: "Les Mieux Notées",
  fastest: "Les Plus Rapides",
};

const currentSortLabel = computed(() => sortLabels[sortCriteria.value]);

function cycleSortCriteria() {
  const order: SortCriteria[] = ["max_auto_or_user", "max_auto", "max_user", "fastest"];
  const currentIndex = order.indexOf(sortCriteria.value);
  const nextIndex = (currentIndex + 1) % order.length;
  sortCriteria.value = order[nextIndex];
}

const query = useSelector(app, (snapshot) => snapshot.context.query);
const tag = useSelector(app, (snapshot) => snapshot.context.tag);

const words = computed(() => splitWords(query.value));
const visible = computed(() => catalog.value.recipes.filter((recipe) => !isHidden(recipe.id)));
const removed = computed(() => catalog.value.recipes.filter((recipe) => isHidden(recipe.id)));

watch(removed, (list) => {
  if (!list.length) showHiddenList.value = false;
});

const seasonsList = ["Multi-saisons", "Liste complète", "Printemps", "Été", "Automne", "Hiver"];

if (seasonIndex.value === undefined || seasonIndex.value === null || seasonIndex.value < 0 || seasonIndex.value >= seasonsList.length) {
  const currentSeasonName = getCurrentSeason();
  const mappedIndex = seasonsList.indexOf(currentSeasonName);
  seasonIndex.value = mappedIndex >= 0 ? mappedIndex : 1;
}

function cycleSeason() {
  seasonIndex.value = (seasonIndex.value + 1) % seasonsList.length;
}

const activeSeason = computed(() => seasonsList[seasonIndex.value >= 0 && seasonIndex.value < seasonsList.length ? seasonIndex.value : 0]);

function matchesSeasonFilter(recipe: Recipe): boolean {
  if (activeSeason.value === "Liste complète") {
    return true;
  }
  const recipeSeasons = getResolvedSeasons(recipe);
  if (activeSeason.value === "Multi-saisons") {
    return recipeSeasons.length === 0;
  }
  return recipeSeasons.includes(activeSeason.value as SeasonName);
}

const topTags = computed(() => {
  const counts = new Map<string, number>();
  for (const recipe of visible.value) {
    for (const recipeTag of recipe.tags) {
      const lower = recipeTag.toLowerCase();
      if (lower.includes("co2") || lower.includes("moins de")) continue;
      counts.set(recipeTag, (counts.get(recipeTag) ?? 0) + 1);
    }
  }
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, TOP_TAGS).map(([name]) => name);
});

const contextFilteredRecipes = computed(() => {
  void storeMapping.value;
  return visible.value
    .map((recipe) => ({ recipe, ...matchRecipe(recipe, words.value) }))
    .filter((result) => result.isMatch && matchesSeasonFilter(result.recipe))
    .map((item) => item.recipe);
});

const filters = computed(() => {
  const baseList = contextFilteredRecipes.value;
  const heartFriendly = baseList.filter(SPECIAL_FILTERS.heartFriendly).length;
  const toAdjust = baseList.filter(SPECIAL_FILTERS.toAdjust).length;

  const cleanTopTags = topTags.value.filter(name => {
    const lower = name.toLowerCase();
    return !lower.includes("co2") && !lower.includes("moins de");
  });

  return [
    { id: null, label: t("gallery.filter.all") },
    { id: "heartFriendly" satisfies SpecialFilter, label: t("gallery.filter.heart", { count: heartFriendly }) },
    { id: "toAdjust" satisfies SpecialFilter, label: t("gallery.filter.adjust", { count: toAdjust }) },
    ...cleanTopTags.map((name) => ({ id: name, label: name })),
  ];
});

function activityToStars(totalActivity: number): number {
  if (totalActivity <= 0) return 0;
  if (totalActivity === 1) return 1;
  if (totalActivity <= 3) return 2;
  if (totalActivity <= 5) return 3;
  if (totalActivity <= 8) return 4;
  return 5;
}

const results = ref<any[]>([]);

function computeAndSortResults() {
  const isTagMatch = (recipe: Recipe): boolean => {
    if (!tag.value) return true;
    const special = SPECIAL_FILTERS[tag.value as SpecialFilter] as ((recipe: Recipe) => boolean) | undefined;
    return special ? special(recipe) : recipe.tags.includes(tag.value);
  };

  const filteredRecipes = visible.value
    .map((recipe) => ({ recipe, ...matchRecipe(recipe, words.value) }))
    .filter((result) => result.isMatch && isTagMatch(result.recipe) && matchesSeasonFilter(result.recipe));

  const itemsWithActivity = filteredRecipes.map((item) => {
    const count = item.recipe.orders?.count || 0;
    const cooked = cookedOverrides.value[item.recipe.id] ?? notes.value[item.recipe.id]?.cooked ?? (item.recipe.orders as any)?.cooked ?? 0;
    const totalActivity = Math.max(0, count + cooked);
    return {
      ...item,
      totalActivity,
      computedStars: activityToStars(totalActivity),
      userStars: starOverrides.value[item.recipe.id] ?? notes.value[item.recipe.id]?.stars ?? 0,
    };
  });

  itemsWithActivity.sort((a, b) => {
    const criteria = sortCriteria.value;

    if (criteria === "max_auto") {
      if (b.totalActivity !== a.totalActivity) {
        return b.totalActivity - a.totalActivity;
      }
    } else if (criteria === "max_auto_or_user") {
      return a.recipe.name.localeCompare(b.recipe.name, "fr", { sensitivity: "base" });
    } else if (criteria === "max_user") {
      if (b.userStars !== a.userStars) {
        return b.userStars - a.userStars;
      }
    } else if (criteria === "fastest") {
      const timeA = a.recipe.totalTime ?? a.recipe.prepTime ?? 9999;
      const timeB = b.recipe.totalTime ?? b.recipe.prepTime ?? 9999;
      if (timeA !== timeB) {
        return timeA - timeB;
      }
    }

    return b.totalActivity - a.totalActivity;
  });

  results.value = itemsWithActivity;
}

watch([query, tag, seasonIndex, sortCriteria, cookedOverrides, starOverrides, notes, storeMapping], () => {
  computeAndSortResults();
}, { immediate: true, deep: true });

function handleOutsideClick(event: MouseEvent) {
  const target = event.target as HTMLElement;
  if (!target.closest(".RecipeCard")) {
    computeAndSortResults();
  }
}

onMounted(() => {
  document.addEventListener("click", handleOutsideClick);
});

onUnmounted(() => {
  document.removeEventListener("click", handleOutsideClick);
});
</script>

<style scoped>
.GalleryView__Grid {
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 1.5rem;
}
</style>