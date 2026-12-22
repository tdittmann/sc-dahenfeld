// @vitest-environment jsdom
import { IonicVue } from '@ionic/vue';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import ShareButton from '@/components/ShareButton.vue';

const native = vi.hoisted(() => ({ share: vi.fn() }));
vi.mock('@/native/platform', () => ({ share: native.share }));

describe('ShareButton', () => {
  it('shares title and website URL; hidden without URL', async () => {
    const w = mount(ShareButton, {
      props: { title: 'Sieg im Derby', url: 'https://sc-dahenfeld.de/a' },
      global: { plugins: [IonicVue] },
    });
    expect(w.find('button').attributes('aria-label')).toBe('Teilen');
    await w.find('button').trigger('click');
    expect(native.share).toHaveBeenCalledWith('Sieg im Derby', 'https://sc-dahenfeld.de/a');

    const none = mount(ShareButton, { props: { title: 'x', url: '' }, global: { plugins: [IonicVue] } });
    expect(none.find('button').exists()).toBe(false);
  });
});
