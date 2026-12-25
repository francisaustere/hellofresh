<template>
  <div class="flex items-center gap-1.5 text-xs text-muted">
    <span class="font-semibold text-text">Fréquence:</span>
    <div class="flex items-center gap-0.5" role="group" aria-label="Niveau d'étoiles automatique">
      <span
        v-for="starIndex in 5"
        :key="starIndex"
        class="transition-transform duration-150 inline-block text-sm"
        :class="{
          'text-yellow-400': starIndex <= effectiveStars,
          'text-gray-300': starIndex > effectiveStars,
          'scale-125 font-bold': starIndex === effectiveStars
        }">
        ★
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{ 
  stars: number; 
  dynamicStars?: number; 
  count: number 
}>();

const effectiveStars = computed(() => {
  return props.dynamicStars ?? props.stars;
});
</script>