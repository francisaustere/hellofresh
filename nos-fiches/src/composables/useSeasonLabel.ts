import { computed, toValue, type ComputedRef, type MaybeRefOrGetter } from "vue";
import { useI18n } from "vue-i18n";
import { useAisles } from "@/composables/useAisles";
import type { Recipe } from "@/engine/recipe.schema";

/** "Automne / Hiver", or "Toutes saisons" for a recipe without a season. */
export function useSeasonLabel(recipe: MaybeRefOrGetter<Recipe>): ComputedRef<string> {
  const { t } = useI18n();
  const { seasonsOf } = useAisles();
  return computed(() => seasonsOf(toValue(recipe)).join(" / ") || t("season.anytime"));
}
