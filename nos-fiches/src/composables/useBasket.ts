import { computed, type ComputedRef, type Ref } from "vue";
import { useSelector } from "@xstate/vue";
import { useAppActor } from "@/composables/useAppActor";
import { useSavedRecord } from "@/composables/useSavedData";
import { DEFAULT_SERVINGS, resolveServings } from "@/engine/quantity.utils";
import type { Recipe } from "@/engine/recipe.schema";
import { buildShoppingList, lineKeys } from "@/engine/shopping.utils";

// When each recipe was added: the list keeps that order
const cart = useSavedRecord<number>("cart");
const cartServings = useSavedRecord<number>("cartServings");
// Per shopping line: ticked, and quantity changed with − / +
const checked = useSavedRecord<boolean>("checked");
const adjustments = useSavedRecord<number>("ingredientAdjustments");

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
};

/** The recipes chosen for the next shopping, and the state of the list. */
export function useBasket(): UseBasketReturn {
  const catalog = useSelector(useAppActor(), (snapshot) => snapshot.context.catalog);
  const recipes = computed(() => Object.entries(cart.value)
    .sort(([, addedAt], [, otherAddedAt]) => addedAt - otherAddedAt)
    .flatMap(([id]) => catalog.value?.get(id) ?? []));

  const isInBasket = (id: string): boolean => id in cart.value;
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
    if (!isInBasket(recipe.id)) cart.value = { ...cart.value, [recipe.id]: Date.now() };
    dropTicks(recipe);
    setServings(recipe, count);
  };

  const listKeys = (): string[] => {
    const { buy, pantry } = buildShoppingList(recipes.value, servingsOf);
    return [...buy, ...pantry].map((line) => line.key);
  };

  // Only touches what this recipe brought: the list may hold recipes this page does not know yet, added on another device
  const remove = (id: string): void => {
    const recipe = catalog.value?.get(id);
    const before = listKeys();
    cart.value = pick(cart.value, (cartId) => cartId !== id);
    cartServings.value = pick(cartServings.value, (cartId) => cartId !== id);
    const after = new Set(listKeys());
    const gone = new Set(before.filter((key) => !after.has(key)));
    checked.value = pick(checked.value, (key) => !gone.has(key));
    adjustments.value = pick(adjustments.value, (key) => !gone.has(key));
    if (recipe) dropAdjustments(recipe);
  };

  const clear = (): (() => void) => {
    const previous = [cart.value, cartServings.value, checked.value, adjustments.value] as const;
    [cart.value, cartServings.value, checked.value, adjustments.value] = [{}, {}, {}, {}];
    // Puts back what was cleared, and keeps what was added since
    return () => {
      cart.value = { ...cart.value, ...previous[0] };
      cartServings.value = { ...cartServings.value, ...previous[1] };
      checked.value = { ...checked.value, ...previous[2] };
      adjustments.value = { ...adjustments.value, ...previous[3] };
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
  };
}
