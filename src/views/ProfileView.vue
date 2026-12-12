<script setup lang="ts">
import { IonContent, IonPage, IonToggle, onIonViewWillEnter, type ToggleCustomEvent } from '@ionic/vue';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import AppBar from '@/components/AppBar.vue';
import AppIcon from '@/components/AppIcon.vue';
import FavouriteButton from '@/components/FavouriteButton.vue';
import SkeletonRows from '@/components/SkeletonRows.vue';
import { useTheme, type ThemeSetting } from '@/composables/useTheme';
import { de } from '@/i18n/de';
import type { Device, DeviceSettings } from '@/models/device';
import { appVersion, isNative, onResume } from '@/native/platform';
import { permission, requestAndRegister } from '@/native/push';
import { entryTarget } from '@/router/targets';
import { useAuthStore } from '@/stores/auth';
import { useDeviceStore } from '@/stores/device';
import { useNavigationStore } from '@/stores/navigation';
import { formatDate } from '@/utils/dates';
import { showToast } from '@/utils/toast';
import { useRoute } from 'vue-router';

/**
 * Profil & Push-Einstellungen (spec §4.13.8.4 c, §4.13.8.7): name and the push switches are
 * stored on the server per device and saved at once; the theme stays on the device. Birthday push
 * and Darstellung only with an admin session.
 */
type Switch = 'pushArticles' | 'pushMatchday' | 'pushBirthdays';

const deviceStore = useDeviceStore();
const auth = useAuthStore();

async function logout(): Promise<void> {
  await auth.logout();
  await showToast(de.login.loggedOut);
}
const nav = useNavigationStore();
const route = useRoute();
const { theme, setTheme } = useTheme();

const menuId = computed(() => Number(route.query.m) || 0);
const name = ref('');
const switches = ref<Pick<Device, Switch>>({ pushArticles: true, pushMatchday: true, pushBirthdays: false });
const saving = ref<Partial<Record<Switch | 'name', boolean>>>({});
const pushState = ref<'granted' | 'denied' | 'prompt'>('prompt');
const version = ref('');
const registering = ref(!deviceStore.device);

const device = computed(() => deviceStore.device);
const native = isNative();

/**
 * "Geburtstage" only with an admin session (decided 2026-12-20). A device that still has it on
 * (e.g. opted in with the old app) keeps the switch, so it can be turned off.
 */
const pushRows = computed<{ key: Switch; title: string; meta: string }[]>(() => [
  { key: 'pushArticles', title: de.profile.articles, meta: de.profile.articlesMeta },
  { key: 'pushMatchday', title: de.profile.matchday, meta: de.profile.matchdayMeta },
  ...(auth.isAdmin || switches.value.pushBirthdays
    ? [{ key: 'pushBirthdays' as const, title: de.profile.birthdays, meta: de.profile.birthdaysMeta }]
    : []),
]);

const themes: { value: ThemeSetting; label: string }[] = [
  { value: 'light', label: de.profile.themeLight },
  { value: 'dark', label: de.profile.themeDark },
  { value: 'system', label: de.profile.themeSystem },
];

/** Impressum link from the app menu (editorial content, not hard-coded). */
const imprint = computed(() => {
  for (const g of nav.groups) {
    const e = g.items.find((i) => i.type === 'page' && i.page === 'imprint');
    if (e) return e;
  }
  return null;
});
const imprintRoute = computed(() => {
  const t = imprint.value ? entryTarget(imprint.value) : null;
  return t && 'route' in t ? t.route : null;
});

// Server state → form (only fields the user is not editing right now).
watch(
  device,
  (d) => {
    if (!d) return;
    if (!saving.value.name) name.value = d.name;
    switches.value = { pushArticles: d.pushArticles, pushMatchday: d.pushMatchday, pushBirthdays: d.pushBirthdays };
  },
  { immediate: true },
);

async function refreshPermission(): Promise<void> {
  pushState.value = await permission();
}

let stopResume: (() => void) | null = null;
onMounted(async () => {
  version.value = await appVersion();
  stopResume = await onResume(() => void refreshPermission());
});
onBeforeUnmount(() => stopResume?.());

onIonViewWillEnter(async () => {
  void refreshPermission();
  if (!deviceStore.device) {
    await deviceStore.register();
  }
  registering.value = false;
});

async function save(changes: DeviceSettings, key: Switch | 'name', rollback: () => void): Promise<void> {
  saving.value = { ...saving.value, [key]: true };
  try {
    await deviceStore.saveSettings(changes);
    await showToast(de.profile.saved);
  } catch {
    rollback();
    await showToast(de.profile.saveFailed);
  } finally {
    saving.value = { ...saving.value, [key]: false };
  }
}

function onToggle(key: Switch, event: ToggleCustomEvent): void {
  const value = event.detail.checked;
  const previous = switches.value[key];
  if (value === previous) return;
  switches.value = { ...switches.value, [key]: value };
  void save({ [key]: value }, key, () => (switches.value = { ...switches.value, [key]: previous }));
}

function saveName(): void {
  const value = name.value.trim();
  const previous = device.value?.name ?? '';
  if (value === previous) return;
  void save({ name: value }, 'name', () => (name.value = previous));
}

async function allowPush(): Promise<void> {
  await requestAndRegister();
  await refreshPermission();
}
</script>

<template>
  <IonPage>
    <AppBar :title="de.profile.title">
      <template #end><FavouriteButton v-if="menuId" :menu-id="menuId" /></template>
    </AppBar>
    <IonContent>
      <SkeletonRows v-if="registering" :count="4" :label="de.common.loading" />
      <template v-else>
        <div v-if="!device" class="notice" role="status"><AppIcon name="wifi-off" />{{ de.profile.deviceOffline }}</div>

        <section class="set-group" aria-labelledby="h-name">
          <h2 id="h-name">{{ de.profile.nameHeading }}</h2>
          <label class="field">
            <span class="visually-hidden">{{ de.profile.nameLabel }}</span>
            <input
              v-model="name"
              type="text"
              maxlength="100"
              autocomplete="nickname"
              enterkeyhint="done"
              :disabled="!device || saving.name"
              @blur="saveName"
              @keydown.enter="($event.target as HTMLInputElement).blur()"
            />
          </label>
          <p class="set-hint">{{ de.profile.nameHint }}</p>
        </section>

        <section class="set-group" aria-labelledby="h-push">
          <h2 id="h-push">{{ de.profile.pushHeading }}</h2>
          <ul class="rows" role="list">
            <li v-for="row in pushRows" :key="row.key">
              <IonToggle
                class="row toggle-row"
                justify="space-between"
                label-placement="start"
                :checked="switches[row.key]"
                :disabled="!device || saving[row.key]"
                @ion-change="onToggle(row.key, $event)"
              >
                <div class="row__main">
                  <div class="row__title">{{ row.title }}</div>
                  <div class="row__meta">{{ row.meta }}</div>
                </div>
              </IonToggle>
            </li>
          </ul>
          <p v-if="!native" class="set-hint">{{ de.profile.pushWeb }}</p>
          <p v-else-if="pushState === 'granted'" class="set-hint">{{ de.profile.pushGranted }}</p>
          <p v-else-if="pushState === 'denied'" class="set-hint">{{ de.profile.pushDenied }}</p>
          <div v-else class="set-hint">
            <p>{{ de.profile.pushPrompt }}</p>
            <button class="btn btn--ghost btn--block push-allow" type="button" @click="allowPush">
              <AppIcon name="bell" />{{ de.profile.pushAllow }}
            </button>
          </div>
        </section>

        <section v-if="auth.isAdmin" class="set-group" aria-labelledby="h-theme">
          <h2 id="h-theme">{{ de.profile.themeHeading }}</h2>
          <div class="radio-seg" role="radiogroup" aria-labelledby="h-theme">
            <label v-for="t in themes" :key="t.value">
              <input
                type="radio"
                name="theme"
                :value="t.value"
                :checked="theme === t.value"
                @change="setTheme(t.value)"
              />
              <span>{{ t.label }}</span>
            </label>
          </div>
        </section>

        <section class="set-group" aria-labelledby="h-admin">
          <h2 id="h-admin">{{ de.profile.adminHeading }}</h2>
          <template v-if="auth.isAdmin">
            <div class="admin-badge">
              <AppIcon name="check" />{{
                de.login.loggedInAs(auth.userName, auth.expires ? formatDate(auth.expires) : '')
              }}
            </div>
            <div class="pad">
              <button class="btn btn--ghost btn--block" type="button" @click="logout">
                <AppIcon name="logout" />{{ de.login.logout }}
              </button>
            </div>
          </template>
          <ul v-else class="rows" role="list">
            <li>
              <RouterLink class="row" :to="{ name: 'login' }">
                <AppIcon name="lock" />
                <div class="row__main">
                  <div class="row__title">{{ de.profile.adminLogin }}</div>
                  <div class="row__meta">{{ de.profile.adminLoginMeta }}</div>
                </div>
                <AppIcon name="chevron" class="row__chev" />
              </RouterLink>
            </li>
          </ul>
        </section>

        <p class="data-note">
          {{ de.profile.version(version) }}
          <template v-if="imprint && imprintRoute">
            · <RouterLink :to="imprintRoute">{{ imprint.title }}</RouterLink>
          </template>
        </p>
      </template>
    </IonContent>
  </IonPage>
</template>

<style scoped>
/* No width: 100% — Ionic forces content-box on ion-toggle, so the padding would overflow. */
.toggle-row {
  min-height: 56px;
}
.toggle-row::part(track) {
  flex: none;
}
.toggle-row::part(label) {
  flex: 1;
  min-width: 0;
  white-space: normal;
  margin-inline-end: var(--space-3);
}
.push-allow {
  margin-top: var(--space-3);
}
</style>
