import { computed, type ComputedRef } from "vue";
import { useSavedSetting } from "@/composables/useSavedData";
import { currentSeason, SEASON_FILTERS, type SeasonFilter } from "@/engine/season.utils";
import { SORTS, toSortKey, type SortKey } from "@/engine/sort.utils";

const seasonIndex = useSavedSetting<number>("seasonIndex", -1);
const storedSort = useSavedSetting<string>("gallery-sort-criteria", "frequency");

const season = computed<SeasonFilter>(() => SEASON_FILTERS[seasonIndex.value] ?? currentSeason());
const sort = computed<SortKey>(() => toSortKey(storedSort.value));

function nextOf<T>(list: readonly T[], current: T): T {
  return list[(list.indexOf(current) + 1) % list.length]!;
}

export type UseGalleryPreferencesReturn = {
  season: ComputedRef<SeasonFilter>,
  sort: ComputedRef<SortKey>,
  setSeason: (filter: SeasonFilter) => void,
  cycleSeason: () => void,
  cycleSort: () => void,
};

/** Season and order of the gallery, saved from one visit to the next. */
export function useGalleryPreferences(): UseGalleryPreferencesReturn {
  const setSeason = (filter: SeasonFilter): void => {
    seasonIndex.value = SEASON_FILTERS.indexOf(filter);
  };

  return {
    season,
    sort,
    setSeason,
    cycleSeason: () => setSeason(nextOf(SEASON_FILTERS, season.value)),
    cycleSort: () => {
      storedSort.value = nextOf(SORTS, sort.value);
    },
  };
}
