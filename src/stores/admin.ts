import { defineStore } from 'pinia';
import { reactive, shallowRef, type Reactive, type ShallowRef } from 'vue';
import { ApiError } from '@/api/http';
import { fetchArena, fetchBirthdays, fetchPlayers, fetchTeamStats } from '@/api/stats';
import type { ArenaPeriod, ArenaStats, Birthdays, Players, TeamKey, TeamStats } from '@/models/stats';
import { useAuthStore } from './auth';

export interface AdminEntry<T> {
  data: ShallowRef<T | null>;
  loading: ShallowRef<boolean>;
  error: ShallowRef<ApiError | null>;
  /** When the data was loaded ("Stand …"). */
  loadedAt: ShallowRef<number | null>;
  load: () => Promise<void>;
  clear: () => void;
}

/**
 * Admin statistics (spec §4.12, M-7): kept in memory only — never in the offline cache — and
 * dropped on logout. A 401 ends the session (revoked or expired token).
 */
export const useAdminStore = defineStore('admin', () => {
  const auth = useAuthStore();

  function entry<T>(fetcher: (headers: Record<string, string>) => Promise<T>): AdminEntry<T> {
    const data = shallowRef<T | null>(null);
    const loading = shallowRef(false);
    const error = shallowRef<ApiError | null>(null);
    const loadedAt = shallowRef<number | null>(null);
    let run = 0;

    async function load(): Promise<void> {
      const current = ++run;
      loading.value = true;
      try {
        const result = await fetcher(auth.headers());
        if (current !== run) return;
        data.value = result;
        loadedAt.value = Date.now();
        error.value = null;
      } catch (e) {
        if (current !== run) return;
        error.value = e instanceof ApiError ? e : new ApiError('parse');
        await auth.handleError(e);
      } finally {
        if (current === run) loading.value = false;
      }
    }

    function clear(): void {
      run++;
      data.value = null;
      loadedAt.value = null;
      error.value = null;
      loading.value = false;
    }

    return { data, loading, error, loadedAt, load, clear };
  }

  const birthdays = entry<Birthdays>((h) => fetchBirthdays(h));
  const players = entry<Players>((h) => fetchPlayers(h));
  const teams: Record<TeamKey, AdminEntry<TeamStats>> = {
    '1': entry((h) => fetchTeamStats('1', h)),
    '2': entry((h) => fetchTeamStats('2', h)),
    beide: entry((h) => fetchTeamStats('beide', h)),
  };

  /** Arena-Auslastung per period + day ("week:" = current week); kept while the app runs. */
  // reactive(): unwraps the refs like the store does for the fixed entries above.
  const arenaEntries = new Map<string, Reactive<AdminEntry<ArenaStats>>>();
  function arena(period: ArenaPeriod, date: string | null): Reactive<AdminEntry<ArenaStats>> {
    const key = `${period}:${date ?? ''}`;
    let e = arenaEntries.get(key);
    if (!e) {
      e = reactive(entry((h) => fetchArena(period, date, h)));
      arenaEntries.set(key, e);
    }
    return e;
  }

  auth.onLogout(() => {
    arenaEntries.forEach((e) => e.clear());
    arenaEntries.clear();
    birthdays.clear();
    players.clear();
    Object.values(teams).forEach((t) => t.clear());
  });

  return { birthdays, players, teams, arena };
});
