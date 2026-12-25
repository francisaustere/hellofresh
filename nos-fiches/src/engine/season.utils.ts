import type { AisleFinder } from "@/engine/aisle.utils";
import type { Recipe } from "@/engine/recipe.schema";
import { normalize } from "@/engine/text.utils";

// Season names are data keys: the aisles file and the saved data hold them written this way.
export const SEASONS = ["Printemps", "Été", "Automne", "Hiver"] as const;
export type SeasonName = typeof SEASONS[number];

/** Season choices of the gallery. The saved data keeps the position in this list, so the order must not change. */
export const SEASON_FILTERS = ["multi", "all", ...SEASONS] as const;
export type SeasonFilter = typeof SEASON_FILTERS[number];

const KEYWORDS: Record<SeasonName, readonly string[]> = {
  "Printemps": [
    "asperge", "petit pois", "pois chiche frais", "radis", "rhubarbe", "ail des ours", "jeune pousse", "mesclun",
    "carotte nouvelle", "oignon nouveau", "sole", "rouget",
  ],
  "Été": [
    "tomate", "courgette", "poivron", "aubergine", "concombre", "haricot vert", "melon", "pastèque", "pêche", "abricot",
    "cerise", "fraise", "framboise", "sardine", "maquereau", "thon", "dorade", "gambas", "crevette",
  ],
  "Automne": [
    "courge", "potimarron", "citrouille", "potiron", "patate douce", "panais", "topinambour", "céleri-rave", "chou-fleur",
    "brocoli", "champignon", "cèpe", "girolle", "châtaigne", "marron", "poire", "pomme", "raisin", "noix", "noisette",
    "truite", "poireau",
  ],
  "Hiver": [
    "poireau", "chou", "chou de bruxelles", "navet", "endive", "mâche", "salsifis", "épinard", "orange", "clémentine",
    "mandarine", "citron", "kiwi", "banane", "avocat", "coquille saint-jacques", "huître", "moule", "cabillaud", "lotte",
    "saumon", "pomme",
  ],
};

const SOUP_TITLE = /\b(soupe|bouillon|veloute)\b/;
const SUMMER_WORDS = /\b(ete|salades?)\b/;

function inOrder(seasons: Set<string>): SeasonName[] {
  return SEASONS.filter((season) => seasons.has(season));
}

/**
 * Seasons guessed from the products named in a text, for what the parents' aisles file does not say. Matches inside
 * words on purpose ("courge" also finds "courgette"): the father wants the seasons left as they are.
 */
export function guessSeasons(text: string): SeasonName[] {
  const source = text.toLowerCase();
  return SEASONS.filter((season) => KEYWORDS[season].some((keyword) => source.includes(keyword)));
}

/** Reads a "Saison" cell such as "Automne|Hiver". "Multi-saisons" gives an empty list. */
export function parseSeasons(cell: string): SeasonName[] {
  const tokens = cell.split(/[|/,;+]+/).map((token) => normalize(token).trim());
  return SEASONS.filter((season) => tokens.some((token) => token.split(" ")[0] === normalize(season)));
}

/** Seasons of a recipe: the ones the parents wrote in their aisles file when there is one, else guessed. Empty means all year round. */
export function recipeSeasons(recipe: Recipe, findAisle: AisleFinder | null): SeasonName[] {
  const names = recipe.ingredients.map((ingredient) => ingredient.name);
  const text = [...names, recipe.name, recipe.headline].join(" | ");
  const seasons = new Set<string>(findAisle
    ? names.flatMap((name) => findAisle(name)?.seasons ?? [])
    : guessSeasons(text));

  if (SOUP_TITLE.test(normalize(recipe.name))) {
    seasons.add("Automne");
    seasons.add("Hiver");
  }
  if (SUMMER_WORDS.test(normalize(text))) seasons.add("Été");
  return inOrder(seasons);
}

export function matchesSeason(seasons: readonly SeasonName[], filter: SeasonFilter): boolean {
  if (filter === "all") return true;
  if (filter === "multi") return !seasons.length;
  return seasons.includes(filter);
}

export function currentSeason(date: Date = new Date()): SeasonName {
  const month = date.getMonth() + 1;
  if (month >= 3 && month <= 5) return "Printemps";
  if (month >= 6 && month <= 8) return "Été";
  if (month >= 9 && month <= 11) return "Automne";
  return "Hiver";
}
