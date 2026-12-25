<template>
  <Teleport to="body">
    <div
      v-bind="$attrs"
      class="ModalDialog fixed inset-0 z-[60] grid place-items-center bg-black/50 p-4"
      @click.self="emit('close')">
      <div
        ref="panel"
        class="grid max-h-full w-full max-w-md gap-4 overflow-auto rounded-card bg-bg p-5 shadow-card outline-none"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
        tabindex="-1">
        <div class="flex items-center justify-between gap-3">
          <h3 class="text-xl font-extrabold">{{ title }}</h3>
          <button
            type="button"
            class="Close"
            :aria-label="t('cart.close')"
            @click="emit('close')">{{ t("common.closeGlyph") }}</button>
        </div>
        <slot />
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";

// The root is a Teleport: classes given by the parent go on the backdrop
defineOptions({ inheritAttrs: false });

defineProps<{ title: string }>();
const emit = defineEmits<{ close: [] }>();

const { t } = useI18n();
const panel = useTemplateRef<HTMLElement>("panel");
const opener = document.activeElement;

// The keyboard starts inside the dialog, and goes back to the button that opened it.
onMounted(() => panel.value?.focus());
onBeforeUnmount(() => {
  if (opener instanceof HTMLElement) opener.focus();
});
</script>
