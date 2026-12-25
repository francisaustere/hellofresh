import { useI18n } from "vue-i18n";
import { useAisles } from "@/composables/useAisles";
import { useBasket } from "@/composables/useBasket";
import { groupByAisle } from "@/engine/aisle.utils";
import { adjustedQuantity, isZeroed, type ShoppingLine, type ShoppingList } from "@/engine/shopping.utils";

export type UseShoppingTextReturn = { writeList: (list: ShoppingList) => string };

/** The shopping list as plain text, to share or print. */
export function useShoppingText(): UseShoppingTextReturn {
  const { t } = useI18n();
  const { recipes, servingsOf, checked, adjustments } = useBasket();
  const { hasAisles, findAisle } = useAisles();

  const writeLine = (line: ShoppingLine): string => {
    const adjustment = adjustments.value[line.key] ?? 0;
    const quantity = adjustedQuantity(line, adjustment);
    const text = quantity ? t("export.line", { name: line.name, quantity }) : line.name;
    if (checked.value[line.key] || isZeroed(line, adjustment)) return `- ~~${text}~~`;
    return line.isShipped ? `- ${text}` : `- ${t("export.pantryLine", { text })}`;
  };

  const writeSection = (title: string, lines: ShoppingLine[]): string => [`[${title}]`, ...lines.map(writeLine)].join("\n");

  const writeList = ({ buy, pantry }: ShoppingList): string => {
    const names = recipes.value.map((recipe) => `• ${t("export.recipe", { name: recipe.name, count: servingsOf(recipe) })}`);
    const sections = hasAisles.value
      ? groupByAisle([...buy, ...pantry], findAisle.value).map(({ order, categories, lines }) => writeSection(
        order === null ? t("aisle.unknown") : t("aisle.name", { categories: categories.join(", "), order }),
        lines,
      ))
      : [writeSection(t("export.buy"), buy), writeSection(t("cart.checkPantry"), pantry)];
    return [
      t("export.title"),
      [t("export.recipes"), ...names].join("\n"),
      ...sections,
      t("export.date", { date: new Date().toLocaleDateString("fr-FR") }),
    ].join("\n\n");
  };

  return { writeList };
}
