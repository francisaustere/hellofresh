import type { Ref } from "vue";
import { useLocalStorage } from "@vueuse/core";
import { DEFAULT_SERVINGS, MAX_SERVINGS } from "@/engine/quantity.utils";

export type StoreMappingEntry = {
  category: string;
  order: number;
  seasons?: string[];
};

const servings = useLocalStorage<number>("servings", DEFAULT_SERVINGS);
const cartServings = useLocalStorage<Record<string, number>>("cartServings", {});
const cart = useLocalStorage<string[]>("cart", []);
const checked = useLocalStorage<Record<string, boolean>>("checked", {});
const ingredientAdjustments = useLocalStorage<Record<string, number>>("ingredientAdjustments", {});
const seasonIndex = useLocalStorage<number>("seasonIndex", -1);

const maxStoreCategories = useLocalStorage<number>("maxStoreCategories", 16);
const storeMapping = useLocalStorage<Record<string, StoreMappingEntry>>("store-mapping", {});
const ingredientTypes = useLocalStorage<Record<string, string>>("ingredient-custom-types", {});

export type UsePreferencesReturn = {
  servings: Ref<number>,
  cartServings: Ref<Record<string, number>>,
  cart: Ref<string[]>,
  checked: Ref<Record<string, boolean>>,
  ingredientAdjustments: Ref<Record<string, number>>,
  seasonIndex: Ref<number>,
  maxStoreCategories: Ref<number>,
  storeMapping: Ref<Record<string, StoreMappingEntry>>,
  ingredientTypes: Ref<Record<string, string>>,
  isInCart: (id: string) => boolean,
  toggleCart: (id: string) => void,
  removeFromCart: (id: string) => void,
  pruneCart: (exists: (id: string) => boolean) => void,
  getCartRecipeServings: (id: string) => number,
  setCartRecipeServings: (id: string, count: number) => void,
  setChecked: (key: string, isChecked: boolean) => void,
  adjustIngredient: (key: string, delta: number) => void,
  clearIngredientAdjustments: () => void,
  setMaxStoreCategories: (max: number) => void,
  setStoreMapping: (mapping: Record<string, StoreMappingEntry>) => void,
  setIngredientType: (ingredientName: string, category: string) => void,
  clearCustomIngredientTypes: () => void,
  clearStoreMapping: () => void,
};

function clampServings(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_SERVINGS;
  return Math.max(1, Math.min(MAX_SERVINGS, Math.round(value)));
}

export function usePreferences(): UsePreferencesReturn {
  const isInCart = (id: string): boolean => cart.value.includes(id);

  const getCartRecipeServings = (id: string): number => {
    const raw = cartServings.value[id];
    return clampServings(raw ?? servings.value ?? DEFAULT_SERVINGS);
  };

  const setCartRecipeServings = (id: string, count: number): void => {
    cartServings.value = {
      ...cartServings.value,
      [id]: clampServings(count),
    };
  };

  const toggleCart = (id: string): void => {
    if (isInCart(id)) {
      cart.value = cart.value.filter((cartId) => cartId !== id);
      const copy = { ...cartServings.value };
      delete copy[id];
      cartServings.value = copy;
    } else {
      cart.value = [...cart.value, id];
      if (cartServings.value[id] === undefined) {
        cartServings.value = {
          ...cartServings.value,
          [id]: clampServings(servings.value ?? DEFAULT_SERVINGS),
        };
      }
    }
  };

  const removeFromCart = (id: string): void => {
    cart.value = cart.value.filter((cartId) => cartId !== id);
    const copy = { ...cartServings.value };
    delete copy[id];
    cartServings.value = copy;
  };

  const pruneCart = (exists: (id: string) => boolean): void => {
    const nextCart = cart.value.filter(exists);
    cart.value = nextCart;
    const allowed = new Set(nextCart);
    const nextServings: Record<string, number> = {};
    for (const [id, count] of Object.entries(cartServings.value)) {
      if (allowed.has(id)) {
        nextServings[id] = clampServings(count);
      }
    }
    cartServings.value = nextServings;
  };

  const setChecked = (key: string, isChecked: boolean): void => {
    checked.value = { ...checked.value, [key]: isChecked };
  };

  const adjustIngredient = (key: string, delta: number): void => {
    const current = ingredientAdjustments.value[key] ?? 0;
    const next = Math.round((current + delta) * 100) / 100;
    if (next === 0) {
      const copy = { ...ingredientAdjustments.value };
      delete copy[key];
      ingredientAdjustments.value = copy;
    } else {
      ingredientAdjustments.value = { ...ingredientAdjustments.value, [key]: next };
    }
  };

  const clearIngredientAdjustments = (): void => {
    ingredientAdjustments.value = {};
  };

  const setMaxStoreCategories = (max: number): void => {
    maxStoreCategories.value = max > 0 ? max : 16;
  };

  const setStoreMapping = (mapping: Record<string, StoreMappingEntry>) => {
    storeMapping.value = mapping;
  };

  const setIngredientType = (ingredientName: string, category: string) => {
    ingredientTypes.value = { ...ingredientTypes.value, [ingredientName.trim().toLowerCase()]: category };
  };

  const clearCustomIngredientTypes = (): void => {
    ingredientTypes.value = {};
  };

  const clearStoreMapping = (): void => {
    storeMapping.value = {};
  };

  return {
    servings,
    cartServings,
    cart,
    checked,
    ingredientAdjustments,
    seasonIndex,
    maxStoreCategories,
    storeMapping,
    ingredientTypes,
    isInCart,
    toggleCart,
    removeFromCart,
    pruneCart,
    getCartRecipeServings,
    setCartRecipeServings,
    setChecked,
    adjustIngredient,
    clearIngredientAdjustments,
    setMaxStoreCategories,
    setStoreMapping,
    setIngredientType,
    clearCustomIngredientTypes,
    clearStoreMapping,
  };
}