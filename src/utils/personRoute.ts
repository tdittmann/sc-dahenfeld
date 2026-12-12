import type { RouteLocationRaw } from 'vue-router';

/**
 * Link to a person page. `season` (projectId) opens the player's statistics of that season
 * ("Saison im Detail") instead of the newest one, e.g. from the Kader of a past season or the
 * line-up of an old match; 0/undefined = newest season.
 */
export function personRoute(id: number, season?: number): RouteLocationRaw {
  return { name: 'person', params: { id }, query: season ? { season: String(season) } : {} };
}
