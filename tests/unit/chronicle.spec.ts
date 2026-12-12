import { describe, expect, it } from 'vitest';
import { fetchChronicle } from '@/api/chronicle';
import { API } from '../mocks/fixtures';
import { http, HttpResponse, server } from '../mocks/server';

const respond = (attributes: Record<string, unknown>) =>
  server.use(
    http.get(`${API}scdapp/chronicle`, () =>
      HttpResponse.json({ data: { type: 'chronicle', id: 'chronicle', attributes } }),
    ),
  );

describe('chronicle API', () => {
  it('reads the texts and the chapters in the order of the API', async () => {
    respond({
      title: 'Titel',
      subtitle: 'Untertitel',
      entries: [
        { id: 12, title: 'Kapitel A', year: '1960er', teaser: 'Text A', date: '2015-03-01T10:00:00+00:00' },
        { id: 7, title: 'Kapitel B', teaser: 'Text B', date: '2016-03-01T10:00:00+00:00' },
        { title: 'ohne id' },
      ],
    });
    expect(await fetchChronicle()).toEqual({
      title: 'Titel',
      subtitle: 'Untertitel',
      entries: [
        { id: 12, title: 'Kapitel A', year: '1960er', teaser: 'Text A' },
        // No chapter year: null, not the publish date.
        { id: 7, title: 'Kapitel B', year: null, teaser: 'Text B' },
      ],
    });
  });

  it('accepts a chronicle without chapters (no category set in the backend)', async () => {
    respond({ title: '', subtitle: '', entries: [] });
    expect((await fetchChronicle()).entries).toEqual([]);
  });
});
