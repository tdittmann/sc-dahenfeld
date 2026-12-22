<script setup lang="ts">
import { IonHeader, IonMenuToggle, IonToolbar, useIonRouter } from '@ionic/vue';
import { de } from '@/i18n/de';
import logo from '@/assets/img/logo.png';
import AppIcon from './AppIcon.vue';

/**
 * Toolbar with the 3 px brand rule (design-tokens §6.3 `.app-bar`). Start: menu or back button;
 * title or the club brand; end: slot (favourite star, share, profile).
 */
const props = defineProps<{ title?: string; brand?: boolean; back?: boolean }>();
const router = useIonRouter();

function goBack(): void {
  if (router.canGoBack()) router.back();
  else router.navigate('/news', 'back', 'replace');
}
</script>

<template>
  <IonHeader>
    <IonToolbar class="app-toolbar">
      <div class="app-bar__inner">
        <button v-if="props.back" class="icon-btn" type="button" :aria-label="de.a11y.back" @click="goBack">
          <AppIcon name="back" />
        </button>
        <IonMenuToggle v-else :auto-hide="false">
          <button class="icon-btn" type="button" :aria-label="de.a11y.openMenu"><AppIcon name="menu" /></button>
        </IonMenuToggle>
        <div v-if="props.brand" class="app-bar__brand">
          <img :src="logo" alt="" width="30" height="32" />
          <h1 class="app-bar__title">{{ de.app.name }}</h1>
        </div>
        <h1 v-else class="app-bar__title">{{ props.title }}</h1>
        <slot name="end" />
      </div>
    </IonToolbar>
  </IonHeader>
</template>

<style scoped>
.app-bar__inner {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  min-height: var(--app-bar-h);
}
.app-bar__title {
  flex: 1;
}
</style>
