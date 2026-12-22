<script setup lang="ts">
/** Loading skeleton of list rows (design-tokens §6.3 `.skel`). */
withDefaults(defineProps<{ count?: number; label?: string }>(), { count: 5, label: '' });
</script>

<template>
  <div :aria-busy="true" :aria-label="label || undefined">
    <div v-for="n in count" :key="n" class="skel-row" aria-hidden="true">
      <div class="skel" />
      <div class="skel-lines">
        <div class="skel" style="width: 90%" />
        <div class="skel" style="width: 60%" />
      </div>
    </div>
  </div>
</template>
