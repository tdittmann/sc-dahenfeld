<script setup lang="ts">
import { IonIcon } from '@ionic/vue';
import { ref, watchEffect } from 'vue';
import AppIcon from './AppIcon.vue';

/**
 * Icon of a menu entry: an Ionicon name chosen in the Joomla backend (e.g. "football-outline").
 * The Ionicons set is bundled with the app (no CDN) and loaded lazily once for the menu.
 */
const props = defineProps<{ name: string }>();
const svg = ref<string | null>(null);

let iconSet: Promise<Record<string, string>> | null = null;
const loadSet = () => (iconSet ??= import('ionicons/icons') as unknown as Promise<Record<string, string>>);
const camel = (name: string) => name.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase());

watchEffect(async () => {
  svg.value = null;
  if (!props.name) return;
  const set = await loadSet();
  svg.value = set[camel(props.name)] ?? null;
});
</script>

<template>
  <IonIcon v-if="svg" :icon="svg" class="icon" aria-hidden="true" />
  <AppIcon v-else name="arrow" />
</template>
