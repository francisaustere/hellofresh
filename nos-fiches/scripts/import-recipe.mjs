import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { heartReview } from "../../scripts/heart.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const parentsDataPath = resolve(root, "../site-parents/data.json");
const parentsImgDir = resolve(root, "../site-parents/img");
const importsImgDir = resolve(parentsImgDir, "imports");
const syncScriptPath = resolve(root, "scripts/sync-data.mjs");

const MAX_SHORT_HEADLINE_LENGTH = 80;

function decodeHtmlEntities(text) {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function htmlToPlainText(html) {
  const withBreaks = String(html)
    .replace(/<\s*li[^>]*>/gi, "\n• ")
    .replace(/<\s*\/\s*li\s*>/gi, "")
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\s*\/\s*p\s*>/gi, "\n")
    .replace(/<[^>]*>/g, " ");

  return decodeHtmlEntities(withBreaks)
    .replace(/\s*\n\s*•\s*/g, "\n• ")
    .replace(/^\s*•\s*/, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function isConciseSubheading(candidate) {
  const cleaned = (candidate || "").replace(/\s+/g, " ").trim();
  if (!cleaned) return false;
  if (cleaned.length > MAX_SHORT_HEADLINE_LENGTH) return false;
  if (/[.!?…]/.test(cleaned)) return false;
  return true;
}

function splitTitleAndHeadline(rawTitle) {
  const cleanedTitle = (rawTitle || "").replace(/\s+/g, " ").trim();
  if (!cleanedTitle) {
    return { name: "", headline: "" };
  }

  // Priorité 1 : complément "avec ..." dans le titre
  const avecMatch = cleanedTitle.match(/^(.+?)\s+(avec\s+.+)$/i);
  if (avecMatch) {
    const baseName = avecMatch[1].trim();
    const avecPart = avecMatch[2].trim();
    if (baseName && isConciseSubheading(avecPart)) {
      return { name: baseName, headline: avecPart };
    }
  }

  // Priorité 2 : complément court commençant par "garni(e) de/d'/du/des ..." ou équivalent
  const garnishMatch = cleanedTitle.match(
    /^(.+?)\s+((?:garni(?:e)?|accompagné(?:e)?|servi(?:e)?|nappé(?:e)?|parsemé(?:e)?)\s+(?:de\s+|d'|du\s+|des\s+).+)$/i
  );
  if (garnishMatch) {
    const baseName = garnishMatch[1].trim();
    const garnishPart = garnishMatch[2].trim();
    if (baseName && isConciseSubheading(garnishPart)) {
      return { name: baseName, headline: garnishPart };
    }
  }

  return { name: cleanedTitle, headline: "" };
}

function parseIsoDurationToMinutes(iso) {
  if (!iso || typeof iso !== "string") return null;
  const hoursMatch = iso.match(/(\d+)H/i);
  const minutesMatch = iso.match(/(\d+)M/i);
  const hours = hoursMatch ? Number.parseInt(hoursMatch[1], 10) : 0;
  const minutes = minutesMatch ? Number.parseInt(minutesMatch[1], 10) : 0;
  const total = hours * 60 + minutes;
  return total > 0 ? total : null;
}

function extractJsonLdRecipe(html) {
  const scriptRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const candidates = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.["@graph"])
          ? parsed["@graph"]
          : [parsed];
      for (const item of candidates) {
        const type = item?.["@type"];
        if (type === "Recipe" || (Array.isArray(type) && type.includes("Recipe"))) {
          return item;
        }
      }
    } catch {
      // Ignore malformed JSON-LD block
    }
  }
  return null;
}

const NUTRIENTS = {
  "Sel": "salt",
  "Matières grasses": "fat",
  "dont acides gras saturés": "satFat",
  "dont sucres": "sugar",
  "Fibres alimentaires": "fiber",
  "Protéines": "protein",
};

// Valeurs par portion publiées par HelloFresh dans la page (même source que ../../scripts/build-data.mjs).
function extractNutrition(html) {
  const json = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  if (!json) return null;
  try {
    const list = JSON.parse(json).props?.pageProps?.ssrPayload?.recipe?.nutrition;
    if (!Array.isArray(list)) return null;
    return Object.fromEntries(
      list.filter((entry) => NUTRIENTS[entry.name]).map((entry) => [NUTRIENTS[entry.name], entry.amount])
    );
  } catch {
    return null;
  }
}

// Le badge « cœur » suit les règles de scripts/heart.mjs. Sans le sel, les graisses saturées ou les
// ingrédients, elles seraient trop indulgentes : la recette reste « pas encore évaluée », jamais verte.
function reviewHeart(ingredients, nutrition) {
  const isComplete = ingredients.length > 0
    && Number.isFinite(nutrition?.salt)
    && Number.isFinite(nutrition?.satFat);
  if (isComplete) return heartReview({ ingredients, nutrition });

  return {
    level: "unknown",
    summary: "Cette recette importée n'a pas encore été évaluée pour le cœur.",
    goods: [],
    swaps: [],
  };
}

function resolveImageCandidates(ld, html, baseUrl) {
  const rawList = [];

  if (Array.isArray(ld?.image)) {
    for (const entry of ld.image) {
      if (typeof entry === "string") rawList.push(entry);
      else if (typeof entry?.url === "string") rawList.push(entry.url);
    }
  } else if (typeof ld?.image === "string") {
    rawList.push(ld.image);
  } else if (typeof ld?.image?.url === "string") {
    rawList.push(ld.image.url);
  }

  const ogMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
    ?? html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  if (ogMatch?.[1]) {
    rawList.push(decodeHtmlEntities(ogMatch[1]));
  }

  const resolved = [];
  const seen = new Set();
  for (const rawUrl of rawList) {
    try {
      const fullUrl = baseUrl ? new URL(rawUrl, baseUrl).toString() : new URL(rawUrl).toString();
      if (!seen.has(fullUrl)) {
        seen.add(fullUrl);
        resolved.push(fullUrl);
      }
    } catch {
      // Ignore invalid URL
    }
  }
  return resolved;
}

async function downloadAndStoreRecipeImage(imageCandidates, recipeId, refererUrl) {
  if (!Array.isArray(imageCandidates) || imageCandidates.length === 0) {
    return null;
  }

  mkdirSync(importsImgDir, { recursive: true });

  for (const candidateUrl of imageCandidates) {
    try {
      const headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept": "image/*,*/*;q=0.8",
      };
      if (refererUrl && /^https?:/i.test(refererUrl)) {
        headers.Referer = refererUrl;
      }

      const res = await fetch(candidateUrl, { headers });
      if (!res.ok) continue;

      const buffer = Buffer.from(await res.arrayBuffer());
      if (buffer.byteLength === 0) continue;

      let ext = extname(new URL(candidateUrl).pathname).toLowerCase();
      if (![".jpg", ".jpeg", ".png", ".webp"].includes(ext)) {
        const ct = (res.headers.get("content-type") || "").toLowerCase();
        if (ct.includes("webp")) ext = ".webp";
        else if (ct.includes("png")) ext = ".png";
        else ext = ".jpg";
      }

      const fileName = `${recipeId}${ext}`;
      const filePath = resolve(importsImgDir, fileName);
      writeFileSync(filePath, buffer);
      return `imports/${fileName}`;
    } catch {
      // Try next image candidate
    }
  }

  return null;
}

function parseNumericToken(rawToken) {
  const unicodeFractions = {
    "½": 0.5,
    "¼": 0.25,
    "¾": 0.75,
    "⅓": 1 / 3,
    "⅔": 2 / 3,
    "⅛": 0.125,
  };
  const trimmed = rawToken.trim();
  if (trimmed in unicodeFractions) {
    return unicodeFractions[trimmed];
  }
  const normalized = trimmed.replace(",", ".");
  if (normalized.includes("/")) {
    const [num, den] = normalized.split("/").map((n) => Number.parseFloat(n.trim()));
    return Number.isFinite(num) && Number.isFinite(den) && den !== 0 ? num / den : null;
  }
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseIngredientLine(rawLine, existingIngredientsByName, fallbackIndex) {
  const cleaned = htmlToPlainText(rawLine);
  const quantityMatch = cleaned.match(
    /^(\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?|[½¼¾⅓⅔⅛])\s*([a-zA-Zéèêàçîôûù().% -]{1,20}?)\s+(?:de\s+|d'|du\s+|des\s+)?(.+)$/i
  );

  let amount = null;
  let unit = "";
  let name = cleaned;

  if (quantityMatch) {
    amount = parseNumericToken(quantityMatch[1]);
    unit = quantityMatch[2].trim();
    name = quantityMatch[3].trim();
  }

  const normalizedKey = name.toLowerCase();
  const existing = existingIngredientsByName.get(normalizedKey);
  const id =
    existing?.id ??
    `custom-ing-${fallbackIndex}-${normalizedKey.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item"}`;

  return {
    id,
    name,
    amount,
    unit,
  };
}

function scaleYield(parsedIngredients, targetServings, baseServings = 2) {
  const factor = targetServings / baseServings;
  const entry = {};
  for (const item of parsedIngredients) {
    if (typeof item.amount === "number" && Number.isFinite(item.amount)) {
      const scaled = Math.round(item.amount * factor * 100) / 100;
      entry[item.id] = [scaled, item.unit];
    } else {
      entry[item.id] = [null, item.unit];
    }
  }
  return entry;
}

async function loadHtmlSource(sourceInput) {
  const trimmed = sourceInput.trim();
  const localCandidate = trimmed.startsWith("file://")
    ? fileURLToPath(trimmed)
    : resolve(root, trimmed);

  if (existsSync(localCandidate)) {
    const html = readFileSync(localCandidate, "utf8");
    const canonicalMatch = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i);
    const pageUrl = canonicalMatch?.[1] ? decodeHtmlEntities(canonicalMatch[1]) : "";
    return { html, pageUrl, label: localCandidate };
  }

  const parsed = new URL(trimmed);
  const response = await fetch(parsed.toString(), {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
    },
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} sur ${parsed.toString()} (accès distant refusé).`);
  }

  const html = await response.text();
  return { html, pageUrl: parsed.toString(), label: parsed.toString() };
}

async function buildRecipeFromHtml(sourceLabel, pageUrl, html, existingCatalog) {
  const slugSource = pageUrl || sourceLabel;
  let slug = `recipe-${Date.now()}`;
  let hostname = "local";

  try {
    const u = new URL(slugSource);
    slug = u.pathname.split("/").filter(Boolean).pop() ?? slug;
    hostname = u.hostname;
  } catch {
    slug = slugSource.split(/[\\/]/).pop()?.replace(/\.html?$/i, "") || slug;
  }

  const hexSuffixMatch = slug.match(/([a-f0-9]{24})$/i);
  const recipeId = hexSuffixMatch ? `${hexSuffixMatch[1]}-fr-FR` : slug;

  const ld = extractJsonLdRecipe(html);

  const rawTitle = ld?.name
    ? htmlToPlainText(String(ld.name))
    : htmlToPlainText(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? "") || slug;

  const { name: rawName, headline: rawHeadline } = splitTitleAndHeadline(rawTitle);

  const prepTime = parseIsoDurationToMinutes(ld?.prepTime);
  const totalTime = parseIsoDurationToMinutes(ld?.totalTime) ?? parseIsoDurationToMinutes(ld?.cookTime) ?? prepTime;

  const kcalMatch = String(ld?.nutrition?.calories ?? "").match(/(\d+(?:[.,]\d+)?)/);
  const kcal = kcalMatch ? Number.parseFloat(kcalMatch[1].replace(",", ".")) : null;

  const keywords = Array.isArray(ld?.keywords)
    ? ld.keywords.map((k) => htmlToPlainText(String(k))).filter(Boolean)
    : typeof ld?.keywords === "string"
      ? ld.keywords.split(",").map((k) => htmlToPlainText(k)).filter(Boolean)
      : [];

  const existingIngredientsByName = new Map();
  for (const r of existingCatalog.recipes ?? []) {
    for (const ing of r.ingredients ?? []) {
      if (ing?.name && ing?.id) {
        existingIngredientsByName.set(String(ing.name).toLowerCase(), ing);
      }
    }
  }

  const rawIngredients = Array.isArray(ld?.recipeIngredient) ? ld.recipeIngredient : [];
  const parsedIngredients = rawIngredients.map((line, idx) =>
    parseIngredientLine(String(line), existingIngredientsByName, idx + 1)
  );

  const ingredients = parsedIngredients.map((item) => ({
    id: item.id,
    name: item.name,
    shipped: existingIngredientsByName.get(item.name.toLowerCase())?.shipped ?? true,
  }));

  const nutrition = extractNutrition(html);

  const yields = {
    "1": scaleYield(parsedIngredients, 1, 2),
    "2": scaleYield(parsedIngredients, 2, 2),
    "3": scaleYield(parsedIngredients, 3, 2),
    "4": scaleYield(parsedIngredients, 4, 2),
    "5": scaleYield(parsedIngredients, 5, 2),
    "6": scaleYield(parsedIngredients, 6, 2),
  };

  const rawInstructions = Array.isArray(ld?.recipeInstructions) ? ld.recipeInstructions : [];
  const steps = rawInstructions.map((stepItem, index) => {
    const rawText = typeof stepItem === "string"
      ? stepItem
      : String(stepItem?.text ?? stepItem?.name ?? "");
    const cleanText = htmlToPlainText(rawText);
    return {
      items: cleanText ? [cleanText] : [],
      tips: [],
      sprite: index,
    };
  });

  if (!ld && parsedIngredients.length === 0 && steps.length === 0) {
    throw new Error("Aucune donnée de recette détectée dans la page.");
  }

  const imageCandidates = resolveImageCandidates(ld, html, pageUrl);
  const localImgRelPath = await downloadAndStoreRecipeImage(imageCandidates, recipeId, pageUrl);
  const spriteCell = localImgRelPath ? [localImgRelPath, 1, 1, 0, 0] : null;

  const today = new Date().toISOString().slice(0, 10);

  return {
    id: recipeId,
    name: rawName,
    headline: rawHeadline,
    url: pageUrl || sourceLabel,
    source: hostname,
    totalTime,
    prepTime,
    difficulty: null,
    tags: keywords,
    kcal,
    nutrition,
    allergens: [],
    utensils: [],
    ingredients,
    yields,
    steps,
    orders: {
      count: 1,
      stars: 5,
      last: today,
    },
    heart: reviewHeart(ingredients, nutrition),
    stepSheet: null,
    thumb: spriteCell,
    hero: spriteCell,
  };
}

export async function importRecipeFromUrl(targetInput) {
  if (!targetInput || typeof targetInput !== "string") {
    throw new Error("Lien ou chemin de fichier manquant.");
  }

  const { html, pageUrl, label } = await loadHtmlSource(targetInput);
  const rawCatalog = JSON.parse(readFileSync(parentsDataPath, "utf8"));
  const recipe = await buildRecipeFromHtml(label, pageUrl, html, rawCatalog);

  const recipes = Array.isArray(rawCatalog.recipes) ? rawCatalog.recipes : [];
  const existingIndex = recipes.findIndex((r) => r.id === recipe.id);
  if (existingIndex >= 0) {
    recipes[existingIndex] = recipe;
  } else {
    recipes.push(recipe);
  }
  rawCatalog.recipes = recipes;

  writeFileSync(parentsDataPath, `${JSON.stringify(rawCatalog, null, 2)}\n`, "utf8");
  execFileSync("node", [syncScriptPath], { cwd: root, stdio: "inherit" });

  return {
    id: recipe.id,
    name: recipe.name,
    imageStored: Boolean(recipe.thumb),
  };
}

const isDirectExecution =
  typeof process.argv[1] === "string" &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

const cliInput = process.argv[2];
if (isDirectExecution && cliInput) {
  importRecipeFromUrl(cliInput)
    .then((res) => {
      console.log(`[import-recipe] OK : ${res.name} (${res.id}) | image locale : ${res.imageStored}`);
    })
    .catch((err) => {
      console.error(`[import-recipe] ERREUR : ${err.message}`);
      process.exit(1);
    });
}