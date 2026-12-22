<script setup lang="ts">
import { IonApp, IonMenu, IonRouterOutlet, menuController, useBackButton, useIonRouter } from '@ionic/vue';
import { watch } from 'vue';
import { useRoute } from 'vue-router';
import sprite from '@/assets/sprite.svg?raw';
import SideMenu from '@/components/SideMenu.vue';
import { setThemeUnlocked } from '@/composables/useTheme';
import { exitApp } from '@/native/platform';
import { useAuthStore } from '@/stores/auth';

const ionRouter = useIonRouter();
const route = useRoute();
const auth = useAuthStore();

// The theme setting only applies with an admin session (light for everyone else).
watch(() => auth.isAdmin, setThemeUnlocked, { immediate: true });

// Session ended (logout, revoked or expired token) while an admin page is open → login.
watch(
  () => auth.isAdmin,
  (admin, was) => {
    if (was && !admin && route.meta.admin) ionRouter.navigate({ name: 'login' }, 'root', 'replace');
  },
);

/**
 * Android back button: Ionic closes overlays (100) and the menu (99) first and goes back in the
 * router history (0). Below that: from a page without history (e.g. opened by a push tap) go to
 * the start screen; on the start screen leave the app.
 */
useBackButton(-1, async () => {
  if (await menuController.isOpen()) return;
  if (ionRouter.canGoBack()) return;
  if (route.name !== 'news') ionRouter.navigate('/news', 'back', 'replace');
  else await exitApp();
});
</script>

<template>
  <IonApp>
    <!-- Icon sprite (inline SVG, no external requests) -->
    <div aria-hidden="true" style="display: none" v-html="sprite" />
    <IonMenu content-id="main" type="overlay">
      <SideMenu />
    </IonMenu>
    <IonRouterOutlet id="main" />
  </IonApp>
</template>
