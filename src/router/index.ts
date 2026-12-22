import { createRouter, createWebHistory } from '@ionic/vue-router';
import type { RouteRecordRaw } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import NewsView from '@/views/NewsView.vue';

/**
 * Routes of spec §4.13.8.7. Views are lazy-loaded except the start screen.
 */

const routes: RouteRecordRaw[] = [
  { path: '/', redirect: '/news' },
  { path: '/news', name: 'news', component: NewsView },
  { path: '/article/:id(\\d+)', name: 'article', component: () => import('@/views/ArticleView.vue'), props: true },
  { path: '/category/:id(\\d+)', name: 'category', component: () => import('@/views/CategoryView.vue'), props: true },
  { path: '/calendar', name: 'calendar', component: () => import('@/views/CalendarView.vue') },
  { path: '/events', name: 'events', component: () => import('@/views/EventsView.vue') },
  { path: '/events/:id(\\d+)', name: 'event', component: () => import('@/views/EventView.vue'), props: true },
  { path: '/teams', name: 'teams', component: () => import('@/views/TeamsView.vue') },
  { path: '/teams/:id(\\d+)', name: 'team', component: () => import('@/views/TeamView.vue'), props: true },
  { path: '/matches/:id(\\d+)', name: 'match', component: () => import('@/views/MatchView.vue'), props: true },
  {
    path: '/persons/:id(\\d+)',
    name: 'person',
    component: () => import('@/views/PersonView.vue'),
    props: (route) => ({ id: String(route.params.id), season: Number(route.query.season) || 0 }),
  },
  { path: '/chronicle', name: 'chronicle', component: () => import('@/views/ChronicleView.vue') },
  { path: '/profile', name: 'profile', component: () => import('@/views/ProfileView.vue') },
  { path: '/admin/login', name: 'login', component: () => import('@/views/LoginView.vue') },
  {
    path: '/admin/birthdays',
    name: 'admin-birthdays',
    component: () => import('@/views/AdminBirthdaysView.vue'),
    meta: { admin: true },
  },
  {
    path: '/admin/players',
    name: 'admin-players',
    component: () => import('@/views/AdminPlayersView.vue'),
    meta: { admin: true },
  },
  {
    path: '/admin/players/all',
    name: 'admin-players-all',
    component: () => import('@/views/AdminPlayersAllView.vue'),
    meta: { admin: true },
  },
  {
    path: '/admin/teams',
    name: 'admin-teams',
    component: () => import('@/views/AdminTeamView.vue'),
    meta: { admin: true },
  },
  {
    path: '/admin/arena',
    name: 'admin-arena',
    component: () => import('@/views/AdminArenaView.vue'),
    meta: { admin: true },
  },
  { path: '/favourites', name: 'favourites', component: () => import('@/views/FavouritesView.vue') },
  { path: '/:pathMatch(.*)*', redirect: '/news' },
];

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

/** Admin pages only with a session (spec §4.13.8.5); the login page is skipped while logged in. */
router.beforeEach(async (to) => {
  if (!to.meta.admin && to.name !== 'login') return true;
  const auth = useAuthStore();
  await auth.init();
  if (to.meta.admin && !auth.isAdmin) return { name: 'login' };
  if (to.name === 'login' && auth.isAdmin) return { name: 'admin-birthdays' };
  return true;
});
