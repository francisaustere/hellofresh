import { ingredientKey } from "@/engine/ingredient.utils";
import { guessSeasons, parseSeasons } from "@/engine/season.utils";
import { normalize } from "@/engine/text.utils";

/** Where a product is in the store. An empty season list means all year round; none at all, not said yet. */
export type Aisle = { category: string, order: number, seasons?: string[] };
/** Aisles by product name, in lowercase. */
export type AisleMap = Record<string, Aisle>;
export type AisleFinder = (name: string) => Aisle | undefined;
export type AisleGroup<T> = { order: number | null, categories: string[], lines: T[] };

const CSV_HEADER = "Rayon,Nom,Ordre,Saison";
const HEADER_CELLS = new Set(["rayon", "type", "nom", "ordre", "ingredient", "produit"]);
const ALL_YEAR = "Multi-saisons";

export function aisleKey(name: string): string {
  return name.trim().toLowerCase();
}

/** Looks a product up by its name, then by what it is ("Tête d'ail" finds "Ail"). */
export function createAisleFinder(aisles: AisleMap): AisleFinder {
  const byName = new Map<string, Aisle>();
  const byProduct = new Map<string, Aisle>();
  for (const [name, aisle] of Object.entries(aisles)) {
    byName.set(normalize(name).trim(), aisle);
    const product = ingredientKey(name);
    if (!byProduct.has(product)) byProduct.set(product, aisle);
  }
  return (name) => byName.get(normalize(name).trim()) ?? byProduct.get(ingredientKey(name));
}

/** Groups lines by aisle number, in walking order. Several families can share a number; unknown products come last. */
export function groupByAisle<T extends { name: string }>(lines: T[], findAisle: AisleFinder): AisleGroup<T>[] {
  const groups = new Map<number | null, AisleGroup<T>>();
  for (const line of lines) {
    const aisle = findAisle(line.name);
    const order = aisle?.order ?? null;
    const group = groups.get(order) ?? { order, categories: [], lines: [] };
    if (aisle && !group.categories.includes(aisle.category)) group.categories.push(aisle.category);
    group.lines.push(line);
    groups.set(order, group);
  }
  return [...groups.values()].sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity));
}

/** The distinct aisles of the store, by name, to choose one for a new product. */
export function listAisles(aisles: AisleMap): Aisle[] {
  const distinct = new Map(Object.values(aisles).map(({ category, order }) => [`${category}|${order}`, { category, order }]));
  return [...distinct.values()].sort((a, b) => a.category.localeCompare(b.category, "fr") || a.order - b.order);
}

function splitCsvLine(line: string, separator: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let isQuoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"' && isQuoted && line[i + 1] === '"') {
      cell += '"';
      i++;
    } else if (char === '"') {
      isQuoted = !isQuoted;
    } else if (char === separator && !isQuoted) {
      cells.push(cell.trim());
      cell = "";
    } else {
      cell += char;
    }
  }
  cells.push(cell.trim());
  return cells;
}

/**
 * Reads an aisles file (Rayon, Nom, Ordre, Saison). A product without an aisle number goes to aisle 1.
 * Null when no line has a number, so a wrong file replaces nothing.
 */
export function parseAisles(content: string): AisleMap | null {
  const lines = content.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
  const rows = lines.map((line) => splitCsvLine(line, line.includes(";") ? ";" : ","));

  const aisles: AisleMap = {};
  let hasOrder = false;
  for (const [category, name, orderCell, seasonCell] of rows) {
    if (!category || !name || HEADER_CELLS.has(normalize(name))) continue;
    const order = Number.parseInt(orderCell ?? "", 10);
    hasOrder ||= order > 0;
    aisles[aisleKey(name)] = { category, order: order || 1, seasons: parseSeasons(seasonCell ?? "") };
  }
  return hasOrder ? aisles : null;
}

/** Writes the aisles with the seasons of the parents' file as they are. Only a product added since gets a guessed season. */
export function formatAisles(aisles: AisleMap): string {
  const quote = (text: string): string => `"${text.replace(/"/g, '""')}"`;
  const rows = Object.entries(aisles).map(([name, { category, order, seasons }]) => {
    const seasonCell = (seasons ?? guessSeasons(name)).join("|") || ALL_YEAR;
    return [quote(category), quote(name.charAt(0).toUpperCase() + name.slice(1)), order, quote(seasonCell)].join(",");
  });
  // The BOM tells Excel the file is UTF-8
  return `\uFEFF${[CSV_HEADER, ...rows].join("\n")}\n`;
}
