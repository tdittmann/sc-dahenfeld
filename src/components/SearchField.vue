<script setup lang="ts">
import AppIcon from './AppIcon.vue';

/** Instant search field (design-tokens `.search`). */
defineProps<{ label: string }>();
const model = defineModel<string>({ required: true });
</script>

<template>
  <label class="search">
    <span class="visually-hidden">{{ label }}</span>
    <AppIcon name="search" />
    <input v-model="model" type="search" :placeholder="label" autocomplete="off" enterkeyhint="search" />
  </label>
</template>
