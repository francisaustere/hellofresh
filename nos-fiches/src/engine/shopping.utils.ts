import type { Recipe } from "@/engine/recipe.schema";
import { ingredientKey } from "@/engine/ingredient.utils";
import { formatQuantity, resolveServings, ingredientAmount, TO_TASTE_UNIT } from "@/engine/quantity.utils";

// Pantry items are listed apart from the same ingredient delivered in the box
const PANTRY_SUFFIX = "|placard";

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

/** Merges the ingredients of the chosen recipes, adding amounts that share a unit. */
export function buildShoppingList(
  recipes: Recipe[],
  servingsByRecipeId: Record<string, number> | number,
): ShoppingList {
  const lines = new Map<string, Accumulator>();
  for (const recipe of recipes) {
    const wantedServings = typeof servingsByRecipeId === "number"
      ? servingsByRecipeId
      : (servingsByRecipeId[recipe.id] ?? 2);
    const recipeServings = resolveServings(recipe, wantedServings);
    for (const ingredient of recipe.ingredients) {
      const key = ingredientKey(ingredient.name) + (ingredient.shipped ? "" : PANTRY_SUFFIX);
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
    pantry: all.filter((line) => !line.isShipped).sort(byUse),
  };
}

/** Détermine le pas naturel (+ / -) selon l'unité et la quantité de base. */
export function getStepForLine(line: ShoppingLine): number {
  if (!line.rawAmounts.length) return 1;
  const [unit, baseAmount] = line.rawAmounts[0];
  const u = unit.toLowerCase();
  if (u === "g" || u === "ml") {
    return baseAmount >= 100 ? 50 : 10;
  }
  if (u === "cl") {
    return baseAmount >= 10 ? 5 : 1;
  }
  return baseAmount < 2 ? 0.5 : 1;
}

/** Calcule le libellé de quantité affiché après application du delta utilisateur. */
export function formatAdjustedLine(line: ShoppingLine, delta = 0): string {
  if (!line.rawAmounts.length) {
    return delta > 0 ? `+${delta}` : line.quantity;
  }
  return line.rawAmounts
    .map(([unit, amount], index) => {
      const adjusted = index === 0 ? Math.max(0, amount + delta) : amount;
      return formatQuantity(adjusted, unit);
    })
    .filter(Boolean)
    .join(" + ");
}