<template>
  <aside
    class="ShoppingSheet fixed inset-y-0 right-0 z-[36] flex w-full max-w-[460px] flex-col border-l border-line bg-bg"
    :aria-label="t('cart.label')">
    <div class="flex items-center justify-between gap-3">
      <h2 class="text-2xl">{{ t("cart.title") }}</h2>
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="Chip"
          @click="dialog = 'store'">{{ t("cart.settings") }}</button>
        <button
          type="button"
          class="Close"
          :aria-label="t('cart.close')"
          @click="app.send({ type: 'CLOSE_SHEET' })">{{ t("common.closeGlyph") }}</button>
      </div>
    </div>

    <div class="grid flex-1 content-start gap-[22px] overflow-auto pt-3.5">
      <template v-if="recipes.length">
        <button
          type="button"
          class="Btn justify-center"
          @click="dialog = 'export'">{{ t("cart.share") }}</button>

        <div>
          <div class="Label mb-2">{{ t("cart.recipes", { count: recipes.length }, recipes.length) }}</div>
          <ul class="grid gap-2">
            <li
              v-for="recipe in recipes"
              :key="recipe.id"
              class="grid grid-cols-[48px_1fr_auto] items-center gap-2.5">
              <SpriteImage
                class="size-12 rounded-lg"
                :cell="recipe.thumb" />
              <div class="grid min-w-0 justify-items-start gap-1">
                <button
                  type="button"
                  class="text-left leading-tight font-semibold"
                  @click="app.send({ type: 'OPEN_RECIPE', id: recipe.id })">{{ recipe.name }}</button>
                <select
                  class="rounded-lg border border-line bg-surface px-2 py-1.5 text-sm font-semibold tabular-nums"
                  :aria-label="t('cart.servingsFor', { name: recipe.name })"
                  :value="servingsOf(recipe)"
                  @change="setServings(recipe, Number(($event.target as HTMLSelectElement).value))">
                  <option
                    v-for="count in servingOptions(recipe)"
                    :key="count"
                    :value="count">{{ t("cart.people", { count }) }}</option>
                </select>
              </div>
              <button
                type="button"
                class="py-2 text-[13px] text-muted underline"
                @click="remove(recipe.id)">{{ t("cart.remove") }}</button>
            </li>
          </ul>
        </div>

        <div class="grid gap-4">
          <div class="Label">{{ t("cart.toBuy", { count: list.buy.length }) }}</div>
          <template v-if="hasAisles">
            <div
              v-for="group in groupByAisle(list.buy, findAisle)"
              :key="group.order ?? 'unknown'">
              <h3 class="text-sm font-bold">
                {{ group.order === null ? t("aisle.unknown") : t("aisle.name", { categories: group.categories.join(", "), order: group.order }) }}
              </h3>
              <ShoppingLines :lines="group.lines" />
            </div>
          </template>
          <ShoppingLines
            v-else
            :lines="list.buy" />
        </div>

        <div>
          <div class="Label mb-1">{{ t("cart.checkPantry") }}</div>
          <ShoppingLines :lines="list.pantry" />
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

    <StoreDialog
      v-if="dialog === 'store'"
      @close="dialog = null" />
    <ExportDialog
      v-if="dialog === 'export'"
      @close="dialog = null"
      @confirm="startExport" />
    <AisleDialog
      v-if="dialog === 'aisle' && lineWithoutAisle"
      :key="lineWithoutAisle.key"
      :product="lineWithoutAisle.name"
      @close="dialog = null"
      @choose="chooseAisle" />
  </aside>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { onKeyStroke } from "@vueuse/core";
import AisleDialog from "@/components/overlays/AisleDialog.vue";
import ExportDialog from "@/components/overlays/ExportDialog.vue";
import ShoppingLines from "@/components/overlays/ShoppingLines.vue";
import StoreDialog from "@/components/overlays/StoreDialog.vue";
import RelatedCard from "@/components/ui/RelatedCard.vue";
import SpriteImage from "@/components/ui/SpriteImage.vue";
import { useAisles } from "@/composables/useAisles";
import { useAppActor, useCatalog } from "@/composables/useAppActor";
import { useBasket } from "@/composables/useBasket";
import { useNotes } from "@/composables/useNotes";
import { useShoppingText } from "@/composables/useShoppingText";
import { useToast } from "@/composables/useToast";
import { groupByAisle, type Aisle } from "@/engine/aisle.utils";
import { servingOptions } from "@/engine/quantity.utils";
import { buildShoppingList } from "@/engine/shopping.utils";
import { fileStamp, shareText } from "@/utils/file.utils";

const SUGGESTION_LIMIT = 4;

const { t } = useI18n();
const app = useAppActor();
const catalog = useCatalog();
const { isHidden, addCooked } = useNotes();
const { recipes, servingsOf, setServings, isInBasket, remove } = useBasket();
const { hasAisles, findAisle, setAisle } = useAisles();
const { writeList } = useShoppingText();
const { showToast } = useToast();

const dialog = ref<"store" | "export" | "aisle" | null>(null);
// Recipes to count as cooked again once the list is really saved or shared
const cookedIds = ref<string[]>([]);

const list = computed(() => buildShoppingList(recipes.value, servingsOf));
const lineWithoutAisle = computed(() => (hasAisles.value
  ? [...list.value.buy, ...list.value.pantry].find((line) => !findAisle.value(line.name)) ?? null
  : null));

const suggestions = computed(() => {
  const keys = new Set(recipes.value.flatMap((recipe) => [...catalog.value.keysOf(recipe)]));
  return catalog.value.related(keys, (recipe) => isInBasket(recipe.id) || isHidden(recipe.id), SUGGESTION_LIMIT);
});

function startExport(ids: string[]): void {
  cookedIds.value = ids;
  void continueExport();
}

function chooseAisle(aisle: Aisle): void {
  if (lineWithoutAisle.value) setAisle(lineWithoutAisle.value.name, aisle);
  void continueExport();
}

/** Asks for the missing aisles one by one, then shares the list. Nothing is counted if the person cancels. */
async function continueExport(): Promise<void> {
  if (lineWithoutAisle.value) {
    dialog.value = "aisle";
    return;
  }
  dialog.value = null;
  const isDone = await shareText(t("cart.title"), writeList(list.value), t("export.fileName", { stamp: fileStamp() }));
  if (!isDone) return;

  const ids = cookedIds.value;
  if (!ids.length) {
    showToast(t("export.done"));
    return;
  }
  for (const id of ids) addCooked(id, 1);
  showToast(t("export.counted", { count: ids.length }, ids.length), () => ids.forEach((id) => addCooked(id, -1)));
}

onKeyStroke("Escape", () => {
  if (dialog.value) dialog.value = null;
  else app.send({ type: "CLOSE_SHEET" });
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
