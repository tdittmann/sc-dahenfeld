<script setup lang="ts">
/** Icon from the club sprite (src/assets/sprite.svg, same 24 px / 2 px stroke set as the website). */
defineProps<{ name: string; size?: 'sm' | 'lg' }>();
</script>

<template>
  <svg :class="['icon', size && `icon--${size}`]" aria-hidden="true" focusable="false">
    <use :href="`#i-${name}`" />
  </svg>
</template>
