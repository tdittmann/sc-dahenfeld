import { describe, expect, it } from 'vitest';
import { toPageNews } from '@/api/articles';
import { article } from '../mocks/fixtures';

describe('News block of a club page', () => {
  it('maps title and articles', () => {
    const news = toPageNews({ title: 'Aktuelles', items: [{ ...article(7).attributes, id: '7' }] });
    expect(news?.title).toBe('Aktuelles');
    expect(news?.items.map((a) => a.id)).toEqual([7]);
  });

  it('is null without a block or without articles', () => {
    expect(toPageNews(null)).toBeNull();
    expect(toPageNews(undefined)).toBeNull();
    expect(toPageNews({ title: 'Aktuelles', items: [] })).toBeNull();
  });
});
