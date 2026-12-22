<script setup lang="ts">
import { IonContent, menuController } from '@ionic/vue';
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { de } from '@/i18n/de';
import type { NavEntry } from '@/models/navigation';
import { appVersion, openInBrowser } from '@/native/platform';
import { entryTarget } from '@/router/targets';
import { useAuthStore } from '@/stores/auth';
import { ADMIN_GROUP, FAV_GROUP, useNavigationStore } from '@/stores/navigation';
import { showToast } from '@/utils/toast';
import logo from '@/assets/img/logo.png';
import AppIcon from './AppIcon.vue';
import MenuEntryIcon from './MenuEntryIcon.vue';

/**
 * Side menu from "App-Navigation" (M-8): collapsible groups (open state remembered), favourites
 * on top only when there are some (M-12). Long press on an entry toggles it as a favourite.
 */
const nav = useNavigationStore();
const auth = useAuthStore();
const adminEntries = [
  { name: 'admin-birthdays', icon: 'gift', title: de.admin.birthdays },
  { name: 'admin-players', icon: 'chart', title: de.admin.players },
  { name: 'admin-teams', icon: 'trophy', title: de.admin.teams },
  { name: 'admin-arena', icon: 'arena', title: de.admin.arena },
] as const;

async function openAdmin(name: string, event: Event): Promise<void> {
  event.preventDefault();
  await menuController.close();
  await router.push({ name });
}
const route = useRoute();
const router = useRouter();
const version = ref('');

onMounted(async () => {
  version.value = await appVersion();
});

const LONG_PRESS_MS = 550;
let pressTimer: ReturnType<typeof setTimeout> | null = null;
let longPressed = false;

function pressStart(entry: NavEntry): void {
  longPressed = false;
  pressTimer = setTimeout(async () => {
    longPressed = true;
    const added = await nav.toggleFavourite(entry.id);
    await showToast(added ? de.menu.favAdded : de.menu.favRemoved);
  }, LONG_PRESS_MS);
}

function pressEnd(): void {
  if (pressTimer) clearTimeout(pressTimer);
  pressTimer = null;
}

async function open(entry: NavEntry, event: Event): Promise<void> {
  event.preventDefault();
  if (longPressed) {
    longPressed = false;
    return;
  }
  const target = entryTarget(entry);
  await menuController.close();
  if ('route' in target) await router.push(target.route);
  else await openInBrowser(target.url);
}

function isCurrent(entry: NavEntry): boolean {
  if (route.query.m) return route.query.m === String(entry.id);
  return entry.type === 'page' && entry.page === route.name;
}

const isExternal = (entry: NavEntry) => entry.type === 'url' || entry.type === 'web';

function toggle(groupId: number, event: Event): void {
  event.preventDefault();
  void nav.toggleGroup(groupId);
}

async function editFavourites(event: Event): Promise<void> {
  event.preventDefault();
  event.stopPropagation();
  await menuController.close();
  await router.push({ name: 'favourites' });
}
</script>

<template>
  <!-- Only .menu__body scrolls: head and footer stay, nothing scrolls past the end. -->
  <IonContent class="menu-content" :scroll-y="false">
    <nav class="menu" :aria-label="de.a11y.mainMenu">
      <div class="menu__head">
        <img :src="logo" alt="" width="44" height="47" />
        <div>
          <b>{{ de.app.name }}</b><span>{{ de.app.founded }}</span>
        </div>
      </div>
      <div class="menu__body">
        <p v-if="nav.menu.error && !nav.groups.length" class="menu__group" role="alert">{{ de.menu.loadError }}</p>

        <details v-if="nav.favourites.length" class="menu__sec" :open="nav.isOpen(FAV_GROUP)">
          <summary class="menu__group menu__group--fav" @click="toggle(FAV_GROUP, $event)">
            <AppIcon name="star-fill" size="sm" />{{ de.menu.favourites }}
            <a class="menu__edit" href="/favourites" @click="editFavourites">{{ de.menu.edit }}</a>
            <AppIcon name="chevron" size="sm" class="menu__chev" />
          </summary>
          <a
            v-for="entry in nav.favourites"
            :key="`fav-${entry.id}`"
            :class="['mi', { 'mi--cta': entry.highlight }]"
            href="#"
            @click="open(entry, $event)"
            @pointerdown="pressStart(entry)"
            @pointerup="pressEnd"
            @pointerleave="pressEnd"
            @pointercancel="pressEnd"
            @contextmenu.prevent
          >
            <MenuEntryIcon :name="entry.icon" />{{ entry.title }}
            <AppIcon v-if="isExternal(entry)" name="external" size="sm" class="mi__ext" />
          </a>
        </details>

        <template v-for="group in nav.groups" :key="group.id">
          <details v-if="group.title" class="menu__sec" :open="nav.isOpen(group.id)">
            <summary class="menu__group" @click="toggle(group.id, $event)">
              {{ group.title }}<AppIcon name="chevron" size="sm" class="menu__chev" />
            </summary>
            <a
              v-for="entry in group.items"
              :key="entry.id"
              :class="['mi', { 'mi--cta': entry.highlight }]"
              href="#"
              :aria-current="isCurrent(entry) ? 'page' : undefined"
              @click="open(entry, $event)"
              @pointerdown="pressStart(entry)"
              @pointerup="pressEnd"
              @pointerleave="pressEnd"
              @pointercancel="pressEnd"
              @contextmenu.prevent
            >
              <MenuEntryIcon :name="entry.icon" />{{ entry.title }}
              <span v-if="isExternal(entry)" class="visually-hidden">({{ de.a11y.external }})</span>
              <AppIcon v-if="isExternal(entry)" name="external" size="sm" class="mi__ext" />
            </a>
          </details>
          <div v-else class="menu__sec">
            <a
              v-for="entry in group.items"
              :key="entry.id"
              :class="['mi', { 'mi--cta': entry.highlight }]"
              href="#"
              :aria-current="isCurrent(entry) ? 'page' : undefined"
              @click="open(entry, $event)"
              @pointerdown="pressStart(entry)"
              @pointerup="pressEnd"
              @pointerleave="pressEnd"
              @pointercancel="pressEnd"
              @contextmenu.prevent
            >
              <MenuEntryIcon :name="entry.icon" />{{ entry.title }}
              <AppIcon v-if="isExternal(entry)" name="external" size="sm" class="mi__ext" />
            </a>
          </div>
        </template>

        <!-- Not from "App-Navigation": added by the app after an admin login (spec §4.13.8.6). -->
        <details v-if="auth.isAdmin" class="menu__sec" :open="nav.isOpen(ADMIN_GROUP)">
          <summary class="menu__group menu__group--admin" @click="toggle(ADMIN_GROUP, $event)">
            <AppIcon name="lock" size="sm" />{{ de.menu.admin }}<AppIcon name="chevron" size="sm" class="menu__chev" />
          </summary>
          <a
            v-for="a in adminEntries"
            :key="a.name"
            class="mi"
            :href="`/admin/${a.name.slice(6)}`"
            :aria-current="route.name === a.name ? 'page' : undefined"
            @click="openAdmin(a.name, $event)"
          >
            <AppIcon :name="a.icon" />{{ a.title }}
          </a>
        </details>
      </div>
      <div class="menu__foot">
        <template v-if="auth.isAdmin && auth.userName"
          >{{ de.menu.signedInAs }} <b>{{ auth.userName }}</b> · </template
        >{{ de.menu.version(version) }}
      </div>
    </nav>
  </IonContent>
</template>

<style scoped>
.menu-content {
  --padding-bottom: 0;
}
.menu-content::part(scroll) {
  padding-bottom: 0;
}
.menu {
  min-height: 100%;
}
.mi {
  -webkit-touch-callout: none;
  user-select: none;
}
</style>
