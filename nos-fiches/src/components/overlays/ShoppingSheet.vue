<template>
  <aside
    class="ShoppingSheet fixed inset-y-0 right-0 z-[36] flex w-full max-w-[440px] flex-col border-l border-line bg-bg"
    :aria-label="t('cart.label')">
    <div class="flex items-center justify-between gap-3">
      <h2 class="text-2xl">{{ t("cart.title") }}</h2>
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="py-1 px-2.5 text-xs font-semibold rounded-lg bg-chip border border-line text-text hover:bg-surface transition flex items-center gap-1"
          @click="showStoreParamModal = true">
          ⚙️ Param Magasin
        </button>
        <button
          type="button"
          class="Close"
          :aria-label="t('cart.close')"
          @click="app.send({ type: 'CLOSE_SHEET' })">{{ t("common.closeGlyph") }}</button>
      </div>
    </div>

    <div class="grid flex-1 content-start gap-[22px] overflow-auto pt-3.5">
      <template v-if="selectedRecipes.length">
        <div>
          <button
            type="button"
            class="w-full py-3 px-4 font-bold bg-green-700 text-white rounded-lg shadow hover:bg-green-800 transition text-center flex items-center justify-center gap-2"
            @click="openConfirmModal">
            🛒 Confirmer et enregistrer / partager la liste
          </button>
        </div>

        <div>
          <div class="mb-2 flex items-center justify-between gap-2">
            <span class="Label">{{ t("cart.recipes", { count: selectedRecipes.length }, selectedRecipes.length) }}</span>
          </div>
          <ul class="grid gap-2">
            <li
              v-for="recipe in selectedRecipes"
              :key="recipe.id"
              class="grid grid-cols-[48px_1fr_auto] items-center gap-2.5 bg-chip/20 p-2 rounded-xl border border-line">
              <SpriteImage
                class="size-12 rounded-lg"
                :cell="recipe.thumb" />

              <div class="min-w-0 grid gap-1">
                <button
                  type="button"
                  class="text-left leading-tight font-semibold hover:underline truncate"
                  @click="app.send({ type: 'OPEN_RECIPE', id: recipe.id })">
                  {{ recipe.name }}
                </button>
                <div class="flex items-center gap-1.5 text-xs text-muted tabular-nums">
                  <span>{{ recipeServingsMap[recipe.id] }} pers.</span>
                  <select
                    :aria-label="`Nombre de personnes pour ${recipe.name}`"
                    class="rounded border border-line bg-surface px-1.5 py-0.5 text-xs font-semibold text-text"
                    :value="recipeServingsMap[recipe.id]"
                    @change="updateRecipeServings(recipe.id, Number(($event.target as HTMLSelectElement).value))">
                    <option
                      v-for="n in servingOptionsFor(recipe)"
                      :key="n"
                      :value="n">
                      {{ n }} pers.
                    </option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                class="text-[13px] text-muted underline self-center px-1"
                @click="removeFromCart(recipe.id)">
                {{ t("cart.remove") }}
              </button>
            </li>
          </ul>
        </div>

        <!-- Affichage "À acheter" : trié par rayons si un mapping est chargé, sinon tri par défaut -->
        <div>
          <div class="Label mb-1">{{ t("cart.toBuy", { count: list.buy.length }) }}</div>
          <template v-if="hasMappingLoaded">
            <div class="grid gap-3">
              <div
                v-for="group in buyGroupedByRayon"
                :key="group.order"
                class="grid gap-1">
                <div class="text-xs font-bold text-muted">
                  {{ group.categoryName }} (Rayon {{ group.order }})
                </div>
                <ShoppingLines :lines="group.lines" />
              </div>
            </div>
          </template>
          <template v-else>
            <ShoppingLines :lines="orderedWithoutMappingLines" />
          </template>
        </div>

        <div>
          <div class="Label mb-1">{{ t("cart.checkPantry") }}</div>
          <ShoppingLines :lines="finalPantryLines" />
        </div>

        <div
          v-if="suggestions.length"
          class="grid gap-2.5">
          <div class="Label">{{ t("cart.suggestions") }}</div>
          <RelatedCard
            v-for="overlap in suggestions"
            :key="overlap.recipe.id"
            :overlap="overlap" />
        </div>
      </template>
      <p
        v-else
        class="text-sm text-muted">{{ t("cart.empty") }}</p>
    </div>

    <div v-if="showStoreParamModal" class="fixed inset-0 z-[55] flex items-center justify-center bg-black/50 p-4">
      <div class="w-full max-w-md rounded-xl bg-bg p-6 shadow-xl border border-line flex flex-col gap-4">
        <div class="flex items-center justify-between">
          <h3 class="text-xl font-bold">Paramètres Magasin</h3>
          <button type="button" class="text-sm font-semibold text-muted hover:text-text" @click="showStoreParamModal = false">✕</button>
        </div>

        <div class="flex flex-col gap-3">
          <label class="w-full py-2.5 px-3 text-xs font-semibold rounded-lg bg-surface border border-line text-text hover:bg-chip transition cursor-pointer text-center flex items-center justify-center gap-1.5">
            📂 Importer ingrédients (fichier CSV)
            <input type="file" accept=".csv" class="hidden" @change="handleImportExcelCsv" />
          </label>

          <button
            type="button"
            class="w-full py-2.5 px-3 text-xs font-semibold rounded-lg bg-surface border border-line text-text hover:bg-chip transition flex items-center justify-center gap-1.5"
            @click="exportIngredientsCsv"
            title="Exporter la liste complète des ingrédients en CSV et sauvegarder les notes en JSON">
            💾 Exporter ingrédients (CSV) + Sauvegarde notes (JSON)
          </button>

          <label class="w-full py-2.5 px-3 text-xs font-semibold rounded-lg bg-surface border border-line text-text hover:bg-chip transition cursor-pointer text-center flex items-center justify-center gap-1.5">
            📥 Importer sauvegarde notes (fichier JSON)
            <input type="file" accept=".json,application/json" class="hidden" @change="handleImportNotesJson" />
          </label>

          <button
            type="button"
            :disabled="isPortageRunning"
            class="w-full py-2.5 px-3 text-xs font-bold rounded-lg bg-green-700 text-white hover:bg-green-800 disabled:opacity-60 transition flex items-center justify-center gap-1.5"
            @click="handlePortageApp"
            title="Synchroniser les données via sync-data.mjs et exporter le CSV + la sauvegarde JSON des notes">
            🚀 {{ isPortageRunning ? "Portage App en cours..." : "Portage App (Sync + CSV + JSON)" }}
          </button>

          <button
            type="button"
            class="w-full py-2.5 px-3 text-xs font-semibold rounded-lg bg-chip border border-line text-muted hover:text-text hover:bg-surface transition flex items-center justify-center gap-1.5"
            @click="resetTestData"
            title="Effacer la mémoire">
            🔄 Réinitialiser (Reset)
          </button>
        </div>

        <div class="flex justify-end pt-2">
          <button
            type="button"
            class="px-4 py-2 text-sm font-bold rounded-lg bg-green-700 text-white hover:bg-green-800 transition"
            @click="showStoreParamModal = false">
            Fermer
          </button>
        </div>
      </div>
    </div>

    <div v-if="showModal" class="fixed inset-0 z-[50] flex items-center justify-center bg-black/50 p-4">
      <div class="w-full max-w-md rounded-xl bg-bg p-6 shadow-xl border border-line flex flex-col gap-4">
        <h3 class="text-xl font-bold">Incrémenter les reproductions ?</h3>
        <p class="text-sm text-muted">
          Souhaitez-vous incrémenter de +1 le compteur de reproductions pour les recettes suivantes ?
        </p>

        <div class="flex flex-col gap-2 max-h-60 overflow-y-auto py-2">
          <label
            v-for="recipe in selectedRecipes"
            :key="recipe.id"
            class="flex items-center gap-3 cursor-pointer text-sm font-medium">
            <input
              type="checkbox"
              v-model="incrementSelections[recipe.id]"
              class="size-4 rounded border-line text-green-700 focus:ring-green-600" />
            <span>{{ recipe.name }} ({{ recipeServingsMap[recipe.id] }} pers.)</span>
          </label>
        </div>

        <div class="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            class="px-4 py-2 text-sm font-semibold rounded-lg bg-chip border border-line hover:bg-surface transition"
            @click="showModal = false">
            Annuler
          </button>
          <button
            type="button"
            class="px-4 py-2 text-sm font-bold rounded-lg bg-green-700 text-white hover:bg-green-800 transition"
            @click="confirmAndExportCart">
            Valider et Exporter
          </button>
        </div>
      </div>
    </div>

    <div v-if="showCategoryModal" class="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
      <div class="w-full max-w-md rounded-xl bg-bg p-6 shadow-xl border border-line flex flex-col gap-4">
        <h3 class="text-xl font-bold">Ingrédient non répertorié</h3>
        <p class="text-sm text-muted">
          L'ingrédient <strong class="text-text">"{{ currentUnknownIngredient }}"</strong> n'a pas encore de rayon. Choisissez une famille de produits :
        </p>

        <select
          v-model="selectedFamilyForUnknown"
          class="w-full rounded-lg border border-line bg-surface p-2.5 text-sm">
          <option disabled value="">-- Choisir une famille de produits --</option>
          <option v-for="family in availableProductFamilies" :key="family" :value="family">
            {{ family }}
          </option>
        </select>

        <div class="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            class="px-4 py-2 text-sm font-semibold rounded-lg bg-chip border border-line hover:bg-surface transition"
            @click="cancelCategorySelection">
            Annuler l'export
          </button>
          <button
            type="button"
            class="px-4 py-2 text-sm font-bold rounded-lg bg-green-700 text-white hover:bg-green-800 transition"
            :disabled="!selectedFamilyForUnknown"
            @click="saveCategoryAndContinue">
            Enregistrer et Continuer
          </button>
        </div>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { onKeyStroke, useLocalStorage, useStorage } from "@vueuse/core";
import SpriteImage from "@/components/ui/SpriteImage.vue";
import RelatedCard from "@/components/ui/RelatedCard.vue";
import ShoppingLines from "@/components/overlays/ShoppingLines.vue";
import { useAppActor, useCatalog } from "@/composables/useAppActor";
import { useNotes } from "@/composables/useNotes";
import { usePreferences, type StoreMappingEntry } from "@/composables/usePreferences";
import type { Recipe } from "@/engine/recipe.schema";
import { DEFAULT_SERVINGS, MAX_SERVINGS, resolveServings, servingOptions } from "@/engine/quantity.utils";
import { buildShoppingList, formatAdjustedLine } from "@/engine/shopping.utils";
import { formatSeasonListForCsv, parseSeasonList } from "@/engine/season.utils";

interface SaveFilePickerType {
  description: string;
  accept: Record<string, string[]>;
}

interface WritableFileStreamLike {
  write: (data: Blob | string) => Promise<void>;
  close: () => Promise<void>;
}

interface FileSystemFileHandleLike {
  createWritable: () => Promise<WritableFileStreamLike>;
}

type ShowSaveFilePickerFn = (options?: {
  suggestedName?: string;
  types?: SaveFilePickerType[];
}) => Promise<FileSystemFileHandleLike>;

const ALL_SERVINGS = Array.from({ length: MAX_SERVINGS }, (_, index) => index + 1);
const SUGGESTION_LIMIT = 4;

const { t } = useI18n();
const app = useAppActor();
const catalog = useCatalog();
const { isHidden, saveNote, notes } = useNotes();
const prefs = usePreferences();
const {
  cart, servings, checked, ingredientAdjustments, removeFromCart,
  maxStoreCategories, storeMapping, ingredientTypes, setMaxStoreCategories,
  setStoreMapping, setIngredientType, clearCustomIngredientTypes, clearStoreMapping
} = prefs;

const localCartServings = useLocalStorage<Record<string, number>>("cartServings", {});
const cookedOverrides = useStorage<Record<string, number>>("recipe-cooked-overrides", {});
const starOverrides = useStorage<Record<string, number>>("recipe-star-overrides", {});

const showModal = ref(false);
const incrementSelections = ref<Record<string, boolean>>({});
const showStoreParamModal = ref(false);
const isPortageRunning = ref(false);

const showCategoryModal = ref(false);
const currentUnknownIngredient = ref<string | null>(null);
const selectedFamilyForUnknown = ref<string>("");

const categoryOrderMap = ref<Record<string, number>>({});

const hasMappingLoaded = computed(() => Object.keys(storeMapping.value).length > 0);

function formatExportTimestamp(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const min = pad(date.getMinutes());
  const ss = pad(date.getSeconds());
  return `${yyyy}-${mm}-${dd}_${hh}-${min}-${ss}`;
}

function servingOptionsFor(recipe: Recipe): number[] {
  const opts = servingOptions(recipe);
  return opts.length ? opts : ALL_SERVINGS;
}

function updateRecipeServings(recipeId: string, count: number) {
  const clamped = Math.max(1, Math.min(MAX_SERVINGS, Math.round(count) || DEFAULT_SERVINGS));
  if (typeof prefs.setCartRecipeServings === "function") {
    prefs.setCartRecipeServings(recipeId, clamped);
  }
  localCartServings.value = {
    ...localCartServings.value,
    [recipeId]: clamped,
  };
}

const recipeServingsMap = computed<Record<string, number>>(() => {
  const map: Record<string, number> = {};
  const sharedCartServings = prefs.cartServings?.value ?? {};
  const fallbackServings = servings?.value ?? DEFAULT_SERVINGS;
  for (const recipe of selectedRecipes.value) {
    const wanted = localCartServings.value[recipe.id]
      ?? sharedCartServings[recipe.id]
      ?? fallbackServings;
    map[recipe.id] = resolveServings(recipe, wanted);
  }
  return map;
});

const familyOrderLookup = computed(() => {
  const lookup = new Map<string, { category: string; order: number }>();

  Object.entries(categoryOrderMap.value).forEach(([cat, ord]) => {
    const trimmed = cat.trim();
    if (trimmed && !isHeaderLineValue(trimmed)) {
      lookup.set(trimmed.toLowerCase(), { category: trimmed, order: ord || 1 });
    }
  });

  Object.values(storeMapping.value).forEach((item) => {
    const trimmed = item.category?.trim();
    if (trimmed && !isHeaderLineValue(trimmed)) {
      const key = trimmed.toLowerCase();
      if (!lookup.has(key)) {
        lookup.set(key, { category: trimmed, order: item.order || 1 });
      }
    }
  });

  return lookup;
});

const availableProductFamilies = computed(() => {
  const families = Array.from(familyOrderLookup.value.values()).map((entry) => entry.category);
  return families.sort((a, b) => a.localeCompare(b, "fr", { sensitivity: "base" }));
});

function isHeaderLineValue(val: string): boolean {
  const lower = val.toLowerCase().trim();
  return (
    lower === "rayon" ||
    lower === "type" ||
    lower === "nom" ||
    lower === "ordre" ||
    lower === "ingrédient" ||
    lower === "produit" ||
    lower === "saison" ||
    lower === "saisons"
  );
}

function splitCsvLine(line: string, separator: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === separator && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCsvContent(content: string) {
  const cleanContent = content.replace(/^\uFEFF/, "");
  const lines = cleanContent.split(/\r?\n/);
  const newMapping: Record<string, StoreMappingEntry> = {};
  const newCatOrders: Record<string, number> = {};
  let maxOrderFound = 1;

  lines.forEach((line, idx) => {
    if (!line.trim()) return;

    const separator = line.includes(";") ? ";" : ",";
    const parts = splitCsvLine(line, separator);

    const [category, name, rawOrder, rawSeason] = parts;

    if (idx === 0 || (category && isHeaderLineValue(category)) || (name && isHeaderLineValue(name))) {
      return;
    }

    if (parts.length >= 3) {
      const order = parseInt(rawOrder, 10) || 1;
      const seasons = parseSeasonList(rawSeason);
      if (name && category) {
        newMapping[name.toLowerCase()] = { category, order, seasons };
        newCatOrders[category] = order;
        if (order > maxOrderFound) {
          maxOrderFound = order;
        }
      }
    }
  });

  clearCustomIngredientTypes();

  categoryOrderMap.value = newCatOrders;
  setStoreMapping(newMapping);
  setMaxStoreCategories(maxOrderFound);
  alert(`Import réussi : ${Object.keys(newMapping).length} ingrédients et ${Object.keys(newCatOrders).length} rayons chargés (cache purgé) !`);
}

function handleImportExcelCsv(event: Event) {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const content = e.target?.result as string;
      if (content.includes("\uFFFD")) {
        const fallbackReader = new FileReader();
        fallbackReader.onload = (fallbackEvent) => {
          try {
            parseCsvContent(fallbackEvent.target?.result as string);
          } catch {
            alert("Erreur lors de la lecture du fichier CSV.");
          }
        };
        fallbackReader.readAsText(file, "windows-1252");
        return;
      }
      parseCsvContent(content);
    } catch {
      alert("Erreur lors de la lecture du fichier CSV.");
    }
  };
  reader.readAsText(file, "utf-8");
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function saveFileWithPickerOrFallback(
  blob: Blob,
  suggestedName: string,
  types: SaveFilePickerType[],
): Promise<boolean> {
  const picker = (window as unknown as { showSaveFilePicker?: ShowSaveFilePickerFn }).showSaveFilePicker;
  if (typeof picker === "function") {
    try {
      const handle = await picker({ suggestedName, types });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return true;
    } catch (error) {
      if ((error as Error)?.name === "AbortError") {
        return false;
      }
      console.warn("[ShoppingSheet] showSaveFilePicker fallback", error);
    }
  }
  triggerDownload(blob, suggestedName);
  return true;
}

async function exportNotesBackupJson(stamp: string) {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    notes: notes.value,
    starOverrides: starOverrides.value,
    cookedOverrides: cookedOverrides.value,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8;" });
  await saveFileWithPickerOrFallback(
    blob,
    `recettes-notes-backup-${stamp}.json`,
    [{ description: "Fichier JSON", accept: { "application/json": [".json"] } }],
  );
}

function handleImportNotesJson(event: Event) {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const raw = JSON.parse(String(e.target?.result ?? "{}"));
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        alert("Fichier JSON invalide.");
        return;
      }

      const incomingNotes = raw.notes && typeof raw.notes === "object" && !Array.isArray(raw.notes)
        ? raw.notes as Record<string, Record<string, unknown>>
        : null;
      const incomingStars = raw.starOverrides && typeof raw.starOverrides === "object" && !Array.isArray(raw.starOverrides)
        ? raw.starOverrides as Record<string, number>
        : null;
      const incomingCooked = raw.cookedOverrides && typeof raw.cookedOverrides === "object" && !Array.isArray(raw.cookedOverrides)
        ? raw.cookedOverrides as Record<string, number>
        : null;

      if (!incomingNotes && !incomingStars && !incomingCooked) {
        alert("Aucune donnée de notes trouvée dans ce fichier JSON.");
        return;
      }

      if (incomingNotes) {
        for (const [id, noteData] of Object.entries(incomingNotes)) {
          if (noteData && typeof noteData === "object" && !Array.isArray(noteData)) {
            saveNote(id, { ...notes.value[id], ...noteData });
          }
        }
      }

      if (incomingStars) {
        const mergedStars: Record<string, number> = { ...starOverrides.value };
        for (const [id, val] of Object.entries(incomingStars)) {
          if (typeof val === "number") mergedStars[id] = val;
        }
        starOverrides.value = mergedStars;
      }

      if (incomingCooked) {
        const mergedCooked: Record<string, number> = { ...cookedOverrides.value };
        for (const [id, val] of Object.entries(incomingCooked)) {
          if (typeof val === "number") mergedCooked[id] = val;
        }
        cookedOverrides.value = mergedCooked;
      }

      alert("Sauvegarde des notes importée et fusionnée avec succès.");
    } catch {
      alert("Erreur lors de la lecture du fichier JSON.");
    } finally {
      target.value = "";
    }
  };
  reader.readAsText(file, "utf-8");
}

async function exportIngredientsCsv() {
  const combinedMapping: Record<string, StoreMappingEntry> = { ...storeMapping.value };

  Object.entries(ingredientTypes.value).forEach(([ingName, catName]) => {
    if (!combinedMapping[ingName]) {
      const orderNum = categoryOrderMap.value[catName] || 1;
      combinedMapping[ingName] = { category: catName, order: orderNum, seasons: [] };
    }
  });

  let csvContent = "\uFEFFRayon,Nom,Ordre,Saison\n";
  Object.entries(combinedMapping).forEach(([name, data]) => {
    const capitalizedName = name.charAt(0).toUpperCase() + name.slice(1);
    const escapedCategory = data.category.replace(/"/g, '""');
    const escapedName = capitalizedName.replace(/"/g, '""');
    const seasonCell = formatSeasonListForCsv(data.seasons, name);
    csvContent += `"${escapedCategory}","${escapedName}",${data.order},"${seasonCell}"\n`;
  });

  const stamp = formatExportTimestamp();
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  await saveFileWithPickerOrFallback(
    blob,
    `grand-frais-mapping-${stamp}.csv`,
    [{ description: "Fichier CSV", accept: { "text/csv": [".csv"] } }],
  );
  await exportNotesBackupJson(stamp);
}

async function handlePortageApp() {
  if (isPortageRunning.value) return;
  isPortageRunning.value = true;
  try {
    const response = await fetch("/api/portage-app", { method: "POST" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.ok) {
      alert(`Erreur lors de la synchronisation (sync-data.mjs) : ${data?.error || response.statusText}`);
      return;
    }

    await exportIngredientsCsv();
    alert(`Portage App terminé : données synchronisées (${data.output || "OK"}) et exports CSV + JSON générés.`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    alert(`Impossible de lancer la synchronisation : ${msg}`);
  } finally {
    isPortageRunning.value = false;
  }
}

function resetTestData() {
  if (window.confirm("Voulez-vous réinitialiser le mapping et les types personnalisés ?")) {
    clearCustomIngredientTypes();
    clearStoreMapping();
    categoryOrderMap.value = {};
    alert("Données de test réinitialisées.");
  }
}

const selectedRecipes = computed(() => (cart?.value ?? [])
  .map((id) => catalog.value?.get(id) ?? null)
  .filter((recipe): recipe is Recipe => recipe !== null));

const list = computed(() => buildShoppingList(selectedRecipes.value, recipeServingsMap.value));

function resolveRayonForLine(name: string): { categoryName: string; order: number } | null {
  const nameKey = name.trim().toLowerCase();
  const mapped = storeMapping.value[nameKey];
  const customCategory = ingredientTypes.value[nameKey];

  let targetCategory = "";
  let targetOrder = 1;

  if (mapped) {
    targetCategory = mapped.category;
    targetOrder = mapped.order;
  } else if (customCategory) {
    targetCategory = customCategory;
    targetOrder = categoryOrderMap.value[customCategory] || 1;
    const foundInMapping = Object.values(storeMapping.value).find(m => m.category === customCategory);
    if (foundInMapping) {
      targetOrder = foundInMapping.order;
    }
  } else {
    return null;
  }

  const validOrd = targetOrder >= 1 ? targetOrder : 1;
  return { categoryName: targetCategory, order: validOrd };
}

const buyGroupedByRayon = computed(() => {
  const buckets: Record<number, { categoryName: string; order: number; lines: typeof list.value.buy }> = {};
  const unmappedLines: typeof list.value.buy = [];

  for (const line of list.value.buy) {
    const resolved = resolveRayonForLine(line.name);
    if (!resolved) {
      unmappedLines.push(line);
      continue;
    }

    if (!buckets[resolved.order]) {
      buckets[resolved.order] = {
        categoryName: resolved.categoryName,
        order: resolved.order,
        lines: []
      };
    }
    buckets[resolved.order].lines.push(line);
  }

  const sortedOrders = Object.keys(buckets).map(Number).sort((a, b) => a - b);
  const result = sortedOrders.map(ord => buckets[ord]).filter(b => b && b.lines.length > 0);

  if (unmappedLines.length > 0) {
    result.push({
      categoryName: "Non classé",
      order: maxStoreCategories.value + 1,
      lines: unmappedLines
    });
  }

  return result;
});

function partitionLinesWithoutMapping<T extends { key: string; quantity?: string }>(lines: T[]): T[] {
  const withQty: T[] = [];
  const checkedOrZero: T[] = [];

  for (const line of lines) {
    const isChecked = checked.value[line.key];
    const hasQty = Boolean(line.quantity && line.quantity.trim() !== "" && line.quantity.trim() !== "0");

    if (hasQty && !isChecked) {
      withQty.push(line);
    } else {
      checkedOrZero.push(line);
    }
  }

  return [...withQty, ...checkedOrZero];
}

const orderedWithoutMappingLines = computed(() => partitionLinesWithoutMapping(list.value.buy));

const finalPantryLines = computed(() => {
  const pantry = [...list.value.pantry];
  const mandatoryItems = [
    { name: "Lait de coco", key: "lait-de-coco|placard", ingredientId: "lait-de-coco" },
    { name: "Lait de soja", key: "lait-de-soja|placard", ingredientId: "lait-de-soja" }
  ];

  mandatoryItems.forEach(item => {
    const exists = pantry.some(p => p.key === item.key || p.name.toLowerCase() === item.name.toLowerCase());
    if (!exists) {
      pantry.push({
        key: item.key,
        name: item.name,
        ingredientId: item.ingredientId,
        isShipped: false,
        quantity: "",
        rawAmounts: [],
        recipeCount: 1
      });
    }
  });

  return pantry;
});

const suggestions = computed(() => {
  if (!selectedRecipes.value.length) return [];
  const keys = new Set(selectedRecipes.value.flatMap((recipe) => [...catalog.value.keysOf(recipe)]));
  return catalog.value.related(keys, (recipe) => cart.value.includes(recipe.id) || isHidden(recipe.id), SUGGESTION_LIMIT);
});

function openConfirmModal() {
  if (!selectedRecipes.value.length) return;
  incrementSelections.value = {};
  selectedRecipes.value.forEach(recipe => {
    incrementSelections.value[recipe.id] = true;
  });
  showModal.value = true;
}

function generateSortedExportContent(): { content: string; missingIngredient: string | null } {
  let content = "MA LISTE DE COURSES (GRAND FRAIS)\n\n";

  content += "RECETTES :\n";
  selectedRecipes.value.forEach(recipe => {
    content += `• ${recipe.name} (${recipeServingsMap.value[recipe.id]} pers.)\n`;
  });
  content += `\n`;

  const allLines = [...list.value.buy, ...finalPantryLines.value];
  if (!allLines.length) return { content, missingIngredient: null };

  if (!hasMappingLoaded.value) {
    const withQty: typeof allLines = [];
    const checkedOrZero: typeof allLines = [];

    for (const line of allLines) {
      const isChecked = checked.value[line.key];
      const hasQty = Boolean(line.quantity && line.quantity.trim() !== "" && line.quantity.trim() !== "0");

      if (hasQty && !isChecked) {
        withQty.push(line);
      } else {
        checkedOrZero.push(line);
      }
    }

    content += "LISTE DE COURSES (SANS FICHIER DE MAPPING) :\n";
    if (withQty.length > 0) {
      content += `\n[À acheter (Quantité > 0)] :\n`;
      withQty.forEach(line => {
        const qty = formatAdjustedLine(line, ingredientAdjustments.value[line.key] ?? 0);
        const itemText = `${line.name}${qty ? ` (${qty})` : ''}`;
        content += `-   ${itemText}\n`;
      });
    }

    if (checkedOrZero.length > 0) {
      content += `\n[À vérifier / Cochés / Sans quantité] :\n`;
      checkedOrZero.forEach(line => {
        const isChecked = checked.value[line.key];
        const qty = formatAdjustedLine(line, ingredientAdjustments.value[line.key] ?? 0);
        const itemText = `${line.name}${qty ? ` (${qty})` : ''}`;
        content += isChecked ? `-   ~~${itemText}~~\n` : `-   ${itemText}\n`;
      });
    }

    content += `\nGénéré le ${new Date().toLocaleDateString('fr-FR')}\n`;
    return { content, missingIngredient: null };
  }

  const buckets: Record<number, { categoryName: string; lines: typeof allLines }> = {};

  for (const line of allLines) {
    const resolved = resolveRayonForLine(line.name);
    if (!resolved) {
      return { content: "", missingIngredient: line.name };
    }

    if (!buckets[resolved.order]) {
      buckets[resolved.order] = { categoryName: resolved.categoryName, lines: [] };
    }
    buckets[resolved.order].lines.push(line);
  }

  content += "LISTE TRIÉE PAR RAYONS :\n";
  const sortedOrders = Object.keys(buckets).map(Number).sort((a, b) => a - b);

  sortedOrders.forEach(ord => {
    const bucket = buckets[ord];
    if (bucket && bucket.lines.length > 0) {
      content += `\n[${bucket.categoryName} (Rayon ${ord})] :\n`;
      bucket.lines.forEach(line => {
        const isChecked = checked.value[line.key];
        const qty = formatAdjustedLine(line, ingredientAdjustments.value[line.key] ?? 0);
        const itemText = `${line.name}${qty ? ` (${qty})` : ''}`;
        content += isChecked ? `-   ~~${itemText}~~\n` : `-   ${itemText}\n`;
      });
    }
  });

  content += `\nGénéré le ${new Date().toLocaleDateString('fr-FR')}\n`;
  return { content, missingIngredient: null };
}

async function finalizeAndExport(content: string) {
  if (navigator.share) {
    try {
      await navigator.share({
        title: "Ma Liste de Courses",
        text: content,
      });
      return;
    } catch (error) {
      if ((error as Error).name !== "AbortError") {
        console.log("Partage annulé.");
      } else {
        return;
      }
    }
  }

  const blob = new Blob(["\uFEFF" + content], { type: "text/plain;charset=utf-8" });
  triggerDownload(blob, `liste-de-courses-${formatExportTimestamp()}.txt`);
}

async function confirmAndExportCart() {
  showModal.value = false;

  selectedRecipes.value.forEach(recipe => {
    if (incrementSelections.value[recipe.id]) {
      const currentVal = cookedOverrides.value[recipe.id]
        ?? notes.value[recipe.id]?.cooked
        ?? (recipe.orders as { cooked?: number } | undefined)?.cooked
        ?? 0;

      const nextVal = currentVal + 1;
      cookedOverrides.value[recipe.id] = nextVal;

      const currentNote = notes.value[recipe.id] || {};
      saveNote(recipe.id, {
        ...currentNote,
        cooked: nextVal
      });
    }
  });

  const { content, missingIngredient } = generateSortedExportContent();
  if (missingIngredient) {
    currentUnknownIngredient.value = missingIngredient;
    selectedFamilyForUnknown.value = "";
    showCategoryModal.value = true;
    return;
  }

  await finalizeAndExport(content);
}

function saveCategoryAndContinue() {
  if (!currentUnknownIngredient.value || !selectedFamilyForUnknown.value) return;

  const familyEntry = familyOrderLookup.value.get(selectedFamilyForUnknown.value.trim().toLowerCase());
  const category = familyEntry?.category || selectedFamilyForUnknown.value.trim();
  const order = familyEntry?.order || 1;
  const ingKey = currentUnknownIngredient.value.trim().toLowerCase();

  const updatedMapping: Record<string, StoreMappingEntry> = {
    ...storeMapping.value,
    [ingKey]: {
      category,
      order,
      seasons: storeMapping.value[ingKey]?.seasons ?? [],
    },
  };
  categoryOrderMap.value = {
    ...categoryOrderMap.value,
    [category]: order,
  };
  setStoreMapping(updatedMapping);
  setIngredientType(currentUnknownIngredient.value, category);

  showCategoryModal.value = false;
  currentUnknownIngredient.value = null;
  selectedFamilyForUnknown.value = "";

  const { content, missingIngredient } = generateSortedExportContent();
  if (missingIngredient) {
    currentUnknownIngredient.value = missingIngredient;
    selectedFamilyForUnknown.value = "";
    showCategoryModal.value = true;
    return;
  }
  finalizeAndExport(content);
}

function cancelCategorySelection() {
  showCategoryModal.value = false;
  currentUnknownIngredient.value = null;
  selectedFamilyForUnknown.value = "";
}

onKeyStroke("Escape", () => {
  showModal.value = false;
  showStoreParamModal.value = false;
  showCategoryModal.value = false;
  app.send({ type: 'CLOSE_SHEET' });
});
</script>

<style scoped>
.ShoppingSheet {
  padding:
    calc(var(--safe-top) + 16px)
    var(--gutter-right)
    calc(var(--safe-bottom) + 16px)
    16px;
}
</style>