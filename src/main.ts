import { IonicVue } from '@ionic/vue';
import { createPinia } from 'pinia';
import { createApp } from 'vue';
import App from './App.vue';
import { router } from './router';

/* Ionic core CSS (no Bootstrap, no CDN) */
import '@ionic/vue/css/core.css';
import '@ionic/vue/css/normalize.css';
import '@ionic/vue/css/structure.css';
import '@ionic/vue/css/typography.css';
import '@ionic/vue/css/display.css';
import '@ionic/vue/css/palettes/dark.class.css';

/* Design system */
import './theme/tokens.css';
import './theme/variables.css';
import './theme/app.css';

import { pruneCache } from './composables/cache';
import { initPush } from './composables/usePush';
import { initTheme } from './composables/useTheme';
import { initVersionCheck } from './composables/useVersionCheck';
import { hideSplash } from './native/splash';
import { useAuthStore } from './stores/auth';
import { useDeviceStore } from './stores/device';
import { useNavigationStore } from './stores/navigation';

async function start(): Promise<void> {
  const pinia = createPinia();
  const app = createApp(App).use(IonicVue, { swipeBackEnabled: true }).use(pinia).use(router);

  await initTheme();
  // Listeners before mounting: a push tap that started the app must not be lost.
  await initPush(router).catch(() => undefined);

  await router.isReady();
  app.mount('#app');
  await hideSplash();

  // Background work after the first paint.
  void useNavigationStore().init();
  void useDeviceStore().register();
  void useAuthStore().init();
  void pruneCache();
  void initVersionCheck();
}

void start();
