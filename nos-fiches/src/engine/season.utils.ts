import { usePreferences } from "@/composables/usePreferences";
import { ingredientKey } from "@/engine/ingredient.utils";

export type SeasonName = "Printemps" | "Été" | "Automne" | "Hiver";
export type ResolvedSeason = string;

export interface RecipeLike {
  season?: string;
  name?: string;
  headline?: string;
  servings?: number;
  baseServings?: number;
  ingredients?: unknown;
}

const SEASON_ORDER: readonly SeasonName[] = ["Printemps", "Été", "Automne", "Hiver"];

const SPRING_FRESH_KEYWORDS: readonly string[] = [
  "asperge",
  "petit pois",
  "pois chiche frais",
  "radis",
  "rhubarbe",
  "ail des ours",
  "jeune pousse",
  "mesclun",
  "carotte nouvelle",
  "oignon nouveau",
  "sole",
  "rouget",
];

const SUMMER_FRESH_KEYWORDS: readonly string[] = [
  "tomate",
  "courgette",
  "poivron",
  "aubergine",
  "concombre",
  "haricot vert",
  "melon",
  "pastèque",
  "pêche",
  "abricot",
  "cerise",
  "fraise",
  "framboise",
  "sardine",
  "maquereau",
  "thon",
  "dorade",
  "gambas",
  "crevette",
];

const AUTUMN_FRESH_KEYWORDS: readonly string[] = [
  "courge",
  "potimarron",
  "citrouille",
  "potiron",
  "patate douce",
  "panais",
  "topinambour",
  "céleri-rave",
  "chou-fleur",
  "brocoli",
  "champignon",
  "cèpe",
  "girolle",
  "châtaigne",
  "marron",
  "poire",
  "pomme",
  "raisin",
  "noix",
  "noisette",
  "truite",
  "poireau",
];

const WINTER_FRESH_KEYWORDS: readonly string[] = [
  "poireau",
  "chou",
  "chou de bruxelles",
  "navet",
  "endive",
  "mâche",
  "salsifis",
  "épinard",
  "orange",
  "clémentine",
  "mandarine",
  "citron",
  "kiwi",
  "banane",
  "avocat",
  "coquille saint-jacques",
  "huître",
  "moule",
  "cabillaud",
  "lotte",
  "saumon",
  "pomme",
];

function normalizeLookupKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

export function normalizeSeasonToken(rawToken: string): SeasonName | null {
  const cleaned = rawToken
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (!cleaned || cleaned.includes("multi") || cleaned.includes("toute")) {
    return null;
  }
  if (cleaned.startsWith("printemps")) return "Printemps";
  if (cleaned === "ete" || cleaned.startsWith("ete ")) return "Été";
  if (cleaned.startsWith("automne")) return "Automne";
  if (cleaned.startsWith("hiver")) return "Hiver";
  return null;
}

export function parseSeasonList(rawValue: string | undefined | null): SeasonName[] {
  if (!rawValue || typeof rawValue !== "string") return [];
  const tokens = rawValue.split(/[|/,;+]+/);
  const unique = new Set<SeasonName>();
  for (const token of tokens) {
    const normalized = normalizeSeasonToken(token);
    if (normalized) {
      unique.add(normalized);
    }
  }
  return SEASON_ORDER.filter((season) => unique.has(season));
}

function matchSeasonsFromHaystack(haystack: string): SeasonName[] {
  const matched: SeasonName[] = [];
  if (matchesAnyKeyword(haystack, SPRING_FRESH_KEYWORDS)) {
    matched.push("Printemps");
  }
  if (matchesAnyKeyword(haystack, SUMMER_FRESH_KEYWORDS)) {
    matched.push("Été");
  }
  if (matchesAnyKeyword(haystack, AUTUMN_FRESH_KEYWORDS)) {
    matched.push("Automne");
  }
  if (matchesAnyKeyword(haystack, WINTER_FRESH_KEYWORDS)) {
    matched.push("Hiver");
  }
  return matched;
}

export function inferSeasonsFromKeywords(text: string | undefined | null): SeasonName[] {
  if (!text || typeof text !== "string") return [];
  return matchSeasonsFromHaystack(text.toLowerCase());
}

export function formatSeasonListForCsv(
  seasons: readonly string[] | undefined | null,
  fallbackText?: string
): string {
  const sourceSeasons =
    Array.isArray(seasons) && seasons.length > 0
      ? seasons
      : inferSeasonsFromKeywords(fallbackText);

  if (sourceSeasons.length === 0) {
    return "Multi-saisons";
  }

  const unique = new Set<SeasonName>();
  for (const s of sourceSeasons) {
    const normalized = normalizeSeasonToken(s);
    if (normalized) {
      unique.add(normalized);
    }
  }
  const ordered = SEASON_ORDER.filter((season) => unique.has(season));
  return ordered.length > 0 ? ordered.join("|") : "Multi-saisons";
}

function extractIngredientNames(ingredients: unknown): string[] {
  if (!Array.isArray(ingredients)) return [];
  const names: string[] = [];
  for (const item of ingredients) {
    if (typeof item === "string" && item.trim()) {
      names.push(item.trim());
    } else if (item && typeof item === "object" && "name" in item) {
      const rawName = (item as { name?: unknown }).name;
      if (typeof rawName === "string" && rawName.trim()) {
        names.push(rawName.trim());
      }
    }
  }
  return names;
}

function parseMlAmount(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return raw;
  }
  if (typeof raw !== "string") return null;
  const normalized = raw.replace(",", ".").toLowerCase();
  const mlMatch = normalized.match(/(\d+(?:\.\d+)?)\s*ml\b/);
  if (mlMatch) {
    const val = Number(mlMatch[1]);
    return Number.isFinite(val) ? val : null;
  }
  const clMatch = normalized.match(/(\d+(?:\.\d+)?)\s*cl\b/);
  if (clMatch) {
    const val = Number(clMatch[1]) * 10;
    return Number.isFinite(val) ? val : null;
  }
  const lMatch = normalized.match(/(\d+(?:\.\d+)?)\s*(?:l|litre|litres)\b/);
  if (lMatch) {
    const val = Number(lMatch[1]) * 1000;
    return Number.isFinite(val) ? val : null;
  }
  return null;
}

function hasHighBrothPerServing(recipe: RecipeLike): boolean {
  const { servings } = usePreferences();
  const recipeServings =
    typeof recipe.servings === "number" && recipe.servings > 0
      ? recipe.servings
      : typeof recipe.baseServings === "number" && recipe.baseServings > 0
      ? recipe.baseServings
      : typeof servings?.value === "number" && servings.value > 0
      ? servings.value
      : 2;

  const checkTextForBrothOver100MlPerPerson = (text: string): boolean => {
    const lower = normalizeLookupKey(text);
    if (!lower.includes("bouillon")) return false;
    const amountMl = parseMlAmount(lower);
    if (amountMl === null) return false;
    return amountMl / recipeServings > 100;
  };

  if (typeof recipe.ingredients === "string") {
    return checkTextForBrothOver100MlPerPerson(recipe.ingredients);
  }

  if (Array.isArray(recipe.ingredients)) {
    for (const item of recipe.ingredients) {
      if (typeof item === "string") {
        if (checkTextForBrothOver100MlPerPerson(item)) return true;
      } else if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        const name = typeof obj.name === "string" ? obj.name : "";
        const unit = typeof obj.unit === "string" ? obj.unit : "";
        const amount = obj.amount ?? obj.quantity ?? obj.qty ?? "";
        const combined = `${name} ${String(amount)} ${unit}`;
        if (normalizeLookupKey(combined).includes("bouillon")) {
          const mlFromCombined = parseMlAmount(combined);
          if (mlFromCombined !== null && mlFromCombined / recipeServings > 100) {
            return true;
          }
          if (typeof amount === "number" && Number.isFinite(amount)) {
            const unitNorm = normalizeLookupKey(unit);
            const ml =
              unitNorm === "cl"
                ? amount * 10
                : unitNorm === "l" || unitNorm.startsWith("litre")
                ? amount * 1000
                : amount;
            if (ml / recipeServings > 100) return true;
          }
        }
      }
    }
  }

  return false;
}

function applyCustomRecipeSeasonRules(recipe: RecipeLike, baseSeasons: SeasonName[]): SeasonName[] {
  const seasons = new Set<SeasonName>(baseSeasons);
  const titleNorm = normalizeLookupKey(recipe.name ?? "");
  const fullTextNorm = normalizeLookupKey(extractFreshSourceText(recipe));

  const titleHasAutumnWinterWord =
    /\b(soupe|bouillon|veloute)\b/.test(titleNorm);

  if (titleHasAutumnWinterWord || hasHighBrothPerServing(recipe)) {
    seasons.add("Automne");
    seasons.add("Hiver");
  }

  const hasSummerWord =
    /\b(ete|salade|salades)\b/.test(titleNorm) ||
    /\b(ete|salade|salades)\b/.test(fullTextNorm);

  if (hasSummerWord) {
    seasons.add("Été");
  }

  return SEASON_ORDER.filter((season) => seasons.has(season));
}

function findMappingEntry(
  mapping: Record<string, { category: string; order: number; seasons?: string[] }>,
  ingName: string
): { category: string; order: number; seasons?: string[] } | undefined {
  const rawLower = ingName.trim().toLowerCase();
  if (mapping[rawLower]) return mapping[rawLower];

  const canonicalKey = normalizeLookupKey(ingredientKey(ingName));
  if (mapping[canonicalKey]) return mapping[canonicalKey];

  const normalizedIng = normalizeLookupKey(ingName);
  for (const [mappedKey, entry] of Object.entries(mapping)) {
    const normalizedMapped = normalizeLookupKey(mappedKey);
    const mappedCanonical = normalizeLookupKey(ingredientKey(mappedKey));
    if (
      normalizedMapped === normalizedIng ||
      normalizedMapped === canonicalKey ||
      mappedCanonical === canonicalKey ||
      mappedCanonical === normalizedIng
    ) {
      return entry;
    }
  }
  return undefined;
}

function resolveSeasonsFromCsvMapping(recipe: RecipeLike): SeasonName[] | null {
  const { storeMapping } = usePreferences();
  const mapping = storeMapping.value;
  if (!mapping || Object.keys(mapping).length === 0) {
    return null;
  }

  const ingredientNames = extractIngredientNames(recipe.ingredients);
  if (ingredientNames.length === 0) {
    return [];
  }

  const matched = new Set<SeasonName>();

  for (const ingName of ingredientNames) {
    const entry = findMappingEntry(mapping, ingName);
    if (!entry || !Array.isArray(entry.seasons) || entry.seasons.length === 0) {
      continue;
    }
    for (const rawSeason of entry.seasons) {
      const normalized = normalizeSeasonToken(rawSeason);
      if (normalized) {
        matched.add(normalized);
      }
    }
  }

  return SEASON_ORDER.filter((season) => matched.has(season));
}

function extractFreshSourceText(recipe: RecipeLike): string {
  const ingredientsText =
    typeof recipe.ingredients === "string"
      ? recipe.ingredients
      : JSON.stringify(recipe.ingredients ?? "");
  const nameText = recipe.name ?? "";
  const headlineText = recipe.headline ?? "";
  return `${ingredientsText} ${nameText} ${headlineText}`.toLowerCase();
}

function matchesAnyKeyword(haystack: string, keywords: readonly string[]): boolean {
  return keywords.some((keyword) => haystack.includes(keyword));
}

export function getResolvedSeasons(recipe: RecipeLike): SeasonName[] {
  const { storeMapping } = usePreferences();
  const hasCsvMapping = Object.keys(storeMapping.value ?? {}).length > 0;

  const baseSeasons = hasCsvMapping
    ? (resolveSeasonsFromCsvMapping(recipe) ?? [])
    : matchSeasonsFromHaystack(extractFreshSourceText(recipe));

  return applyCustomRecipeSeasonRules(recipe, baseSeasons);
}

export function getResolvedSeason(recipe: RecipeLike): ResolvedSeason {
  const seasons = getResolvedSeasons(recipe);
  return seasons.length > 0 ? seasons.join(" / ") : "Toutes saisons";
}

export function matchesSeasonFilter(
  recipe: RecipeLike,
  selectedSeason: string
): boolean {
  if (!selectedSeason || selectedSeason === "Liste complète") {
    return true;
  }

  const seasons = getResolvedSeasons(recipe);

  if (selectedSeason === "Multi-saisons" || selectedSeason === "Toutes saisons") {
    return seasons.length === 0;
  }

  return seasons.includes(selectedSeason as SeasonName);
}

export function formatRecipeSeasonsLabel(recipe: RecipeLike): string {
  const seasons = getResolvedSeasons(recipe);
  return seasons.length > 0 ? seasons.join(" / ") : "Toutes saisons";
}

export function getRecipeSeason(recipe: RecipeLike): string {
  return recipe.season || "Toutes Saisons";
}

export function getCurrentSeason(date: Date = new Date()): SeasonName {
  const month = date.getMonth() + 1;
  if (month >= 3 && month <= 5) return "Printemps";
  if (month >= 6 && month <= 8) return "Été";
  if (month >= 9 && month <= 11) return "Automne";
  return "Hiver";
}