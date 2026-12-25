// Adds one HelloFresh recipe to site-parents/, then copies the data into the app.
// Used by the "Importer une recette" field, or from a terminal:
//   node scripts/import-recipe.mjs <link or saved .html page> [...]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { buildImportedRecipe, isRecipeUrl, readRecipePage } from "./imported-recipe.mjs";
import { syncData } from "./sync-data.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dataPath = resolve(root, "../site-parents/data.json");
const imagesDir = resolve(root, "../site-parents/img");

const PHOTO_BASE = "https://img.hellofresh.com/f_auto,fl_lossy,q_auto,w_1200/hellofresh_s3";
const PHOTO_WIDTH = 800;
const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
  "Accept-Language": "fr-FR,fr;q=0.9",
};

// Messages below are shown as they are to the parents, so they are in French.

async function readSource(input) {
  // Windows puts quotes around a path copied from the file explorer
  const source = input.trim().replace(/^"(.*)"$/, "$1");
  if (isRecipeUrl(source)) {
    const response = await fetch(source, { headers: HEADERS });
    if (!response.ok) throw new Error(`HelloFresh a refusé la page (${response.status}). Enregistrez-la depuis le navigateur, puis importez le fichier .html.`);
    return response.text();
  }

  const file = source.startsWith("file://") ? fileURLToPath(source) : resolve(root, source);
  if (!/\.html?$/i.test(file)) throw new Error("il faut un lien de recette hellofresh.fr, ou une page enregistrée en .html.");
  if (!existsSync(file)) throw new Error(`fichier introuvable : ${file}`);
  return readFileSync(file, "utf8");
}

async function savePhoto(id, imagePath) {
  if (!imagePath) return null;
  try {
    const response = await fetch(`${PHOTO_BASE}${imagePath}`, { headers: HEADERS });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const name = `imports/${id}.webp`;
    mkdirSync(resolve(imagesDir, "imports"), { recursive: true });
    await sharp(Buffer.from(await response.arrayBuffer())).resize(PHOTO_WIDTH).webp({ quality: 70 }).toFile(resolve(imagesDir, name));
    return [name, 1, 1, 0, 0];
  } catch (error) {
    console.warn("[import-recipe] no photo", error.message);
    return null;
  }
}

export async function importRecipe(input) {
  const page = readRecipePage(await readSource(input));

  const data = JSON.parse(readFileSync(dataPath, "utf8"));
  const index = data.recipes.findIndex(({ id }) => id === page.id);
  const existing = data.recipes[index];
  // Importing again refreshes the recipe but keeps its orders and photos
  const photo = existing?.thumb ? null : await savePhoto(page.id, page.imagePath);
  const imported = buildImportedRecipe(page, data, photo, existing);
  if (existing) data.recipes[index] = imported;
  else data.recipes.push(imported);

  writeFileSync(dataPath, `${JSON.stringify(data, null, 2)}\n`);
  syncData();
  return { id: imported.id, name: imported.name };
}

if (resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  for (const input of process.argv.slice(2)) {
    const { id, name } = await importRecipe(input);
    console.log(`[import-recipe] ${name} (${id})`);
  }
}
