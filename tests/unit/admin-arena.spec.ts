// @vitest-environment jsdom
import { IonicVue } from '@ionic/vue';
import { mount, RouterLinkStub } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaStats } from '@/models/stats';
import { monthJson, weekJson } from '../mocks/arena';

/* ---- View --------------------------------------------------------------------------------- */

const api = vi.hoisted(() => ({ fetchArena: vi.fn() }));
vi.mock('@/api/stats', async (orig) => {
  const actual = await orig<typeof import('@/api/stats')>();
  return { ...actual, fetchArena: (...args: Parameters<typeof actual.fetchArena>) => api.fetchArena(...args) };
});
vi.mock('@ionic/vue', async (orig) => {
  const actual = await orig<typeof import('@ionic/vue')>();
  const { onMounted } = await import('vue');
  return { ...actual, onIonViewWillEnter: (fn: () => void) => onMounted(fn) };
});
vi.mock('vue-router', async (orig) => {
  const actual = await orig<typeof import('vue-router')>();
  return { ...actual, useRoute: () => ({ query: {} }) };
});

const global = { plugins: [IonicVue], stubs: { RouterLink: RouterLinkStub, AppBar: true } };

async function asAdmin() {
  setActivePinia(createPinia());
  const { useAuthStore } = await import('@/stores/auth');
  const secure = (await import('@/native/secureStorage')) as unknown as { __keychain: Map<string, string> };
  secure.__keychain.set('adminToken', 'tok');
  vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('offline'));
  await useAuthStore().init();
}

const NO_RECORDING = { ...weekJson, recordingSince: null, hasData: false };
const NO_DATA = { ...weekJson, hasData: false };
/** Fixtures through the real mapper (no network in jsdom). */
async function mapped(json: unknown): Promise<ArenaStats> {
  const actual = await vi.importActual<typeof import('@/api/stats')>('@/api/stats');
  return actual.toArena(json);
}

describe('Admin: Arena-Auslastung', () => {
  beforeEach(async () => {
    await asAdmin();
    api.fetchArena.mockReset();
  });

  it('shows period, KPIs with change, the incomplete note, bars, lead time and the plan', async () => {
    api.fetchArena.mockResolvedValue(await mapped(weekJson));
    const { default: View } = await import('@/views/AdminArenaView.vue');
    const w = mount(View, { global });
    await vi.waitFor(() => expect(w.find('.kpis').exists()).toBe(true));

    expect(api.fetchArena).toHaveBeenCalledWith('week', null, expect.any(Object));
    expect(w.find('.period__label').text()).toBe('KW 5114.–20.12.2026');
    expect(w.find('.period__step--next').attributes('disabled')).toBeDefined();
    const kpis = w.findAll('.kpis > div').map((d) => d.text());
    expect(kpis[0]).toBe('40,5 hGebucht−1,5 h zu KW 50');
    expect(kpis[1]).toBe('44 %Auslastung+1 Prozentpunkt');
    expect(w.find('.kpis small.is-down').exists()).toBe(true);
    expect(w.find('.data-note--warn').text()).toContain('Daten unvollständig an 1 Tag');
    expect(w.findAll('.col-chart li')).toHaveLength(7);
    expect(w.find('.col-chart .is-incomplete .col-chart__flag').exists()).toBe(true);
    expect(w.findAll('.chart-key--rows li').map((l) => l.text())).toEqual([
      'Am selben Tag10,5 h · 26 %',
      '1–7 Tage vorher17 h · 42 %',
      'Mehr als 7 Tage vorher13 h · 32 %',
    ]);
    // Plan: rows = slots, columns = 7 days, states as classes + text
    expect(w.findAll('.slot-grid tbody tr')).toHaveLength(2);
    expect(w.findAll('.slot-grid thead th')).toHaveLength(7);
    expect(w.findAll('.slot-grid td.is-blocked')).toHaveLength(1);
    expect(w.findAll('.slot-grid td.is-unknown')).toHaveLength(1);
    expect(w.findAll('.slot-grid td[data-l="5"]')).toHaveLength(6);
  });

  it('tapping a cell shows its exact value', async () => {
    api.fetchArena.mockResolvedValue(await mapped(weekJson));
    const { default: View } = await import('@/views/AdminArenaView.vue');
    const w = mount(View, { global });
    await vi.waitFor(() => expect(w.find('.slot-grid').exists()).toBe(true));
    expect(w.find('.slot-tip').text()).toBe('Feld antippen für den genauen Wert');
    await w.findAll('.slot-grid tbody tr')[0]!.findAll('td')[2]!.trigger('click');
    expect(w.find('.slot-tip').text()).toBe('Mi 16.12. 17:00–17:30 · Blockiert');
    expect(w.find('.slot-grid td.is-sel').exists()).toBe(true);
  });

  it('switches to the month (heatmap) and steps back a period', async () => {
    const week = await mapped(weekJson);
    const month = await mapped(monthJson);
    api.fetchArena.mockImplementation(async (p: string) => (p === 'month' ? month : week));
    const { default: View } = await import('@/views/AdminArenaView.vue');
    const w = mount(View, { global });
    await vi.waitFor(() => expect(w.find('.kpis').exists()).toBe(true));

    await w.find('#ar-tab-month').trigger('click');
    // The month that contains the first day of the week shown.
    expect(api.fetchArena).toHaveBeenLastCalledWith('month', '2026-12-14', expect.any(Object));
    await vi.waitFor(() => expect(w.find('.period__label').text()).toBe('Dezember 2026bis heute'));
    expect(w.find('#ar-tab-month').attributes('aria-selected')).toBe('true');
    expect(w.findAll('.slot-grid td[data-l="4"]')).toHaveLength(2);
    expect(w.find('.col-chart--dense').exists()).toBe(true);
    expect(w.find('.chart-key--scale').exists()).toBe(true);
    await w.findAll('.slot-grid tbody tr')[0]!.findAll('td')[6]!.trigger('click');
    expect(w.find('.slot-tip').text()).toBe('Sonntag 17:00–17:30 · keine Daten');

    await w.find('#ar-tab-week').trigger('click');
    await vi.waitFor(() => expect(w.find('.period__step').attributes('disabled')).toBeUndefined());
    await w.find('.period__step').trigger('click');
    expect(api.fetchArena).toHaveBeenLastCalledWith('week', '2026-12-07', expect.any(Object));
  });

  it('shows the empty state before the first recording and the period note without data', async () => {
    api.fetchArena.mockResolvedValueOnce(await mapped(NO_RECORDING));
    const { default: View } = await import('@/views/AdminArenaView.vue');
    const w = mount(View, { global });
    await vi.waitFor(() => expect(w.find('.state h2').text()).toBe('Noch keine Daten erfasst.'));

    setActivePinia(createPinia());
    await asAdmin();
    api.fetchArena.mockResolvedValueOnce(await mapped(NO_DATA));
    const w2 = mount(View, { global });
    await vi.waitFor(() =>
      expect(w2.find('.data-note').text()).toBe(
        'Für diesen Zeitraum gibt es keine Daten. Die Erfassung läuft seit 30.11.2026.',
      ),
    );
    expect(w2.find('.kpis').exists()).toBe(false);
    expect(w2.find('.period').exists()).toBe(true);
  });

  it('shows the error state with retry', async () => {
    const { ApiError } = await import('@/api/http');
    api.fetchArena.mockRejectedValueOnce(new ApiError('timeout'));
    const { default: View } = await import('@/views/AdminArenaView.vue');
    const w = mount(View, { global });
    await vi.waitFor(() => expect(w.find('.state[role="alert"]').exists()).toBe(true));
    api.fetchArena.mockResolvedValueOnce(await mapped(weekJson));
    await w.find('.state button').trigger('click');
    await vi.waitFor(() => expect(w.find('.kpis').exists()).toBe(true));
  });
});
