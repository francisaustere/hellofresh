import { computed, type ComputedRef, type Ref } from "vue";
import { useSelector } from "@xstate/vue";
import { useAppActor } from "@/composables/useAppActor";
import { useSavedSetting } from "@/composables/useSavedData";
import { DEFAULT_SERVINGS, resolveServings } from "@/engine/quantity.utils";
import type { Recipe } from "@/engine/recipe.schema";
import { buildShoppingList, lineKeys } from "@/engine/shopping.utils";

const cart = useSavedSetting<string[]>("cart", []);
const cartServings = useSavedSetting<Record<string, number>>("cartServings", {});
// Per shopping line: ticked, and quantity changed with − / +
const checked = useSavedSetting<Record<string, boolean>>("checked", {});
const adjustments = useSavedSetting<Record<string, number>>("ingredientAdjustments", {});

function pick<T>(record: Record<string, T>, keep: (key: string) => boolean): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([key]) => keep(key)));
}

export type UseBasketReturn = {
  recipes: ComputedRef<Recipe[]>,
  checked: Ref<Record<string, boolean>>,
  adjustments: Ref<Record<string, number>>,
  isInBasket: (id: string) => boolean,
  servingsOf: (recipe: Recipe) => number,
  setServings: (recipe: Recipe, count: number) => void,
  add: (recipe: Recipe, count: number) => void,
  remove: (id: string) => void,
  /** Empties the list, ticks and changes included. Returns a function that puts everything back. */
  clear: () => () => void,
  setChecked: (key: string, isChecked: boolean) => void,
  setAdjustment: (key: string, adjustment: number) => void,
  /** Forgets recipes that left the data, and ticks of products no longer on the list. */
  prune: () => void,
};

/** The recipes chosen for the next shopping, and the state of the list. */
export function useBasket(): UseBasketReturn {
  const catalog = useSelector(useAppActor(), (snapshot) => snapshot.context.catalog);
  const recipes = computed(() => cart.value.flatMap((id) => catalog.value?.get(id) ?? []));

  const isInBasket = (id: string): boolean => cart.value.includes(id);
  const servingsOf = (recipe: Recipe): number => resolveServings(recipe, cartServings.value[recipe.id] ?? DEFAULT_SERVINGS);

  // A change made with − / + was meant for the previous amount
  const dropAdjustments = (recipe: Recipe): void => {
    const keys = new Set(lineKeys(recipe));
    adjustments.value = pick(adjustments.value, (key) => !keys.has(key));
  };

  // A product already ticked may now be needed in a larger amount
  const dropTicks = (recipe: Recipe): void => {
    const keys = new Set(lineKeys(recipe));
    checked.value = pick(checked.value, (key) => !keys.has(key));
  };

  const setServings = (recipe: Recipe, count: number): void => {
    if (count > servingsOf(recipe)) dropTicks(recipe);
    cartServings.value = { ...cartServings.value, [recipe.id]: resolveServings(recipe, count) };
    dropAdjustments(recipe);
  };

  const add = (recipe: Recipe, count: number): void => {
    if (!isInBasket(recipe.id)) cart.value = [...cart.value, recipe.id];
    dropTicks(recipe);
    setServings(recipe, count);
  };

  const prune = (): void => {
    if (!catalog.value) return;
    cart.value = recipes.value.map((recipe) => recipe.id);
    cartServings.value = pick(cartServings.value, isInBasket);
    const { buy, pantry } = buildShoppingList(recipes.value, servingsOf);
    const keys = new Set([...buy, ...pantry].map((line) => line.key));
    checked.value = pick(checked.value, (key) => keys.has(key));
    adjustments.value = pick(adjustments.value, (key) => keys.has(key));
  };

  const remove = (id: string): void => {
    const recipe = catalog.value?.get(id);
    cart.value = cart.value.filter((cartId) => cartId !== id);
    if (recipe) dropAdjustments(recipe);
    prune();
  };

  const clear = (): (() => void) => {
    const previous = [cart.value, cartServings.value, checked.value, adjustments.value] as const;
    cart.value = [];
    prune();
    return () => {
      [cart.value, cartServings.value, checked.value, adjustments.value] = previous;
    };
  };

  return {
    recipes,
    checked,
    adjustments,
    isInBasket,
    servingsOf,
    setServings,
    add,
    remove,
    clear,
    setChecked: (key, isChecked) => {
      checked.value = { ...checked.value, [key]: isChecked };
    },
    setAdjustment: (key, adjustment) => {
      const rounded = Math.round(adjustment * 100) / 100;
      adjustments.value = { ...pick(adjustments.value, (other) => other !== key), ...(rounded && { [key]: rounded }) };
    },
    prune,
  };
}
