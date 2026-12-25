import { computed, type ComputedRef } from "vue";
import { replaceSavedRecord, useSavedRecord } from "@/composables/useSavedData";
import { aisleKey, createAisleFinder, listAisles, type Aisle, type AisleFinder, type AisleMap } from "@/engine/aisle.utils";
import type { Recipe } from "@/engine/recipe.schema";
import { recipeSeasons, type SeasonName } from "@/engine/season.utils";

const AISLES = "store-mapping";
const CUSTOM_TYPES = "ingredient-custom-types";

const aisles = useSavedRecord<Aisle>(AISLES);
// Aisles chosen one by one in earlier versions; new choices go straight to `aisles`
const customTypes = useSavedRecord<string>(CUSTOM_TYPES);

const allAisles = computed<AisleMap>(() => {
  const known = Object.values(aisles.value);
  const custom = Object.entries(customTypes.value).flatMap(([name, category]) => {
    const order = known.find((aisle) => aisle.category === category)?.order;
    return order ? [[name, { category, order }] as const] : [];
  });
  return { ...Object.fromEntries(custom), ...aisles.value };
});
const hasAisles = computed(() => Object.keys(allAisles.value).length > 0);
const findAisle = computed(() => createAisleFinder(allAisles.value));
const choices = computed(() => listAisles(allAisles.value));

// Read by every card of the gallery: worked out once per recipe, again when the aisles change.
const seasonCache = computed(() => ({
  finder: hasAisles.value ? findAisle.value : null,
  byId: new Map<string, SeasonName[]>(),
}));

export type UseAislesReturn = {
  aisles: ComputedRef<AisleMap>,
  hasAisles: ComputedRef<boolean>,
  /** Distinct aisles, to choose one for a new product. */
  choices: ComputedRef<Aisle[]>,
  findAisle: ComputedRef<AisleFinder>,
  seasonsOf: (recipe: Recipe) => SeasonName[],
  /** Replaces all the aisles. Returns a function that puts the previous ones back. */
  replaceAisles: (next: AisleMap) => () => void,
  setAisle: (name: string, aisle: Aisle) => void,
};

/** The parents' store: which aisle each product is in, and its seasons. */
export function useAisles(): UseAislesReturn {
  const seasonsOf = (recipe: Recipe): SeasonName[] => {
    const { finder, byId } = seasonCache.value;
    const seasons = byId.get(recipe.id) ?? recipeSeasons(recipe, finder);
    byId.set(recipe.id, seasons);
    return seasons;
  };

  const replaceAisles = (next: AisleMap): (() => void) => {
    const previous = { aisles: aisles.value, customTypes: customTypes.value };
    replaceSavedRecord(AISLES, next);
    replaceSavedRecord(CUSTOM_TYPES, {});
    return () => {
      replaceSavedRecord(AISLES, previous.aisles);
      replaceSavedRecord(CUSTOM_TYPES, previous.customTypes);
    };
  };

  const setAisle = (name: string, { category, order }: Aisle): void => {
    aisles.value = { ...aisles.value, [aisleKey(name)]: { category, order } };
  };

  return { aisles: allAisles, hasAisles, choices, findAisle, seasonsOf, replaceAisles, setAisle };
}
