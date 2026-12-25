import type { Ingredient, Recipe } from "@/engine/recipe.schema";
import { ingredientKey } from "@/engine/ingredient.utils";
import { formatQuantity, ingredientAmount, resolveServings, TO_TASTE_UNIT } from "@/engine/quantity.utils";

// Pantry items are listed apart from the same ingredient delivered in the box
const PANTRY_SUFFIX = "|placard";
// Always listed under "À vérifier dans le placard" in the father's version, unless a chosen recipe already asks for them
const ALWAYS_CHECKED = ["Lait de coco", "Lait de soja"];

export type ShoppingLine = {
  key: string,
  name: string,
  ingredientId: string,
  isShipped: boolean,
  quantity: string,
  rawAmounts: [string, number][],
  recipeCount: number,
};

export type ShoppingList = { buy: ShoppingLine[], pantry: ShoppingLine[] };

type Accumulator = Omit<ShoppingLine, "quantity" | "rawAmounts" | "recipeCount"> & {
  amounts: Map<string, number>,
  recipeIds: Set<string>,
};

function lineKey({ name, shipped }: Ingredient): string {
  return ingredientKey(name) + (shipped ? "" : PANTRY_SUFFIX);
}

/** Keys of the shopping lines a recipe feeds. */
export function lineKeys(recipe: Recipe): string[] {
  return recipe.ingredients.map(lineKey);
}

function alwaysChecked(lines: ShoppingLine[]): ShoppingLine[] {
  const listed = lines.map((line) => ingredientKey(line.name));
  return ALWAYS_CHECKED
    .filter((name) => !listed.some((key) => key.startsWith(ingredientKey(name))))
    .map((name) => ({
      key: ingredientKey(name) + PANTRY_SUFFIX,
      name,
      ingredientId: "",
      isShipped: false,
      quantity: "",
      rawAmounts: [],
      recipeCount: 0,
    }));
}

/** Merges the ingredients of the chosen recipes, adding amounts that share a unit. */
export function buildShoppingList(recipes: Recipe[], servingsOf: (recipe: Recipe) => number): ShoppingList {
  const lines = new Map<string, Accumulator>();
  for (const recipe of recipes) {
    const recipeServings = resolveServings(recipe, servingsOf(recipe));
    for (const ingredient of recipe.ingredients) {
      const key = lineKey(ingredient);
      const line = lines.get(key) ?? {
        key,
        name: ingredient.name,
        ingredientId: ingredient.id,
        isShipped: ingredient.shipped,
        amounts: new Map<string, number>(),
        recipeIds: new Set<string>(),
      };
      const [amount, unit] = ingredientAmount(recipe, ingredient.id, recipeServings) ?? [null, ""];
      if (amount && unit !== TO_TASTE_UNIT) line.amounts.set(unit, (line.amounts.get(unit) ?? 0) + amount);
      line.recipeIds.add(recipe.id);
      lines.set(key, line);
    }
  }

  const all: ShoppingLine[] = [...lines.values()].map(({ amounts, recipeIds, ...line }) => {
    const rawAmounts = [...amounts.entries()];
    return {
      ...line,
      rawAmounts,
      quantity: rawAmounts.map(([unit, amount]) => formatQuantity(amount, unit)).join(" + "),
      recipeCount: recipeIds.size,
    };
  });
  const byUse = (a: ShoppingLine, b: ShoppingLine): number => b.recipeCount - a.recipeCount || a.name.localeCompare(b.name, "fr");
  return {
    buy: all.filter((line) => line.isShipped).sort(byUse),
    pantry: [...all.filter((line) => !line.isShipped).sort(byUse), ...(all.length ? alwaysChecked(all) : [])],
  };
}

/** Step of the − / + buttons, from the unit and the amount. */
export function adjustmentStep(line: ShoppingLine): number {
  const [unit, amount] = line.rawAmounts[0] ?? ["", 1];
  if (unit === "g" || unit === "ml") return amount >= 100 ? 50 : 10;
  if (unit === "cl") return amount >= 10 ? 5 : 1;
  return line.rawAmounts.length && amount < 2 ? 0.5 : 1;
}

/** Change to apply for one tap on − or +, never below zero. */
export function nextAdjustment(line: ShoppingLine, current: number, direction: 1 | -1): number {
  const amount = line.rawAmounts[0]?.[1] ?? 0;
  return Math.max(-amount, current + direction * adjustmentStep(line));
}

/** True when the parents brought the quantity down to nothing. */
export function isZeroed(line: ShoppingLine, adjustment: number): boolean {
  return line.rawAmounts.length === 1 && line.rawAmounts[0]![1] + adjustment <= 0;
}

/** Quantity shown once the parents' own change is applied. The change is on the first unit. */
export function adjustedQuantity(line: ShoppingLine, adjustment: number): string {
  if (!line.rawAmounts.length) return adjustment > 0 ? `+${adjustment}` : line.quantity;
  if (isZeroed(line, adjustment)) return "0";
  return line.rawAmounts
    .map(([unit, amount], index) => [index ? amount : amount + adjustment, unit] as const)
    .filter(([amount]) => amount > 0)
    .map(([amount, unit]) => formatQuantity(amount, unit))
    .join(" + ");
}
