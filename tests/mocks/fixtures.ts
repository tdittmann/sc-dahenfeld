/** Fake API data (no real persons). Shapes match com_scd_app's read models. */

export const API = 'https://api.test/v1/';

export function article(id: number, extra: Record<string, unknown> = {}) {
  return {
    type: 'articles',
    id: String(id),
    attributes: {
      title: `Testbeitrag ${id}`,
      date: '2026-12-12T09:12:00+00:00',
      author: 'Redaktion',
      category: { id: 8, title: 'Aktive Mannschaft' },
      image: null,
      imageAlt: '',
      teaser: 'Kurzer Text …',
      hits: 10,
      ...extra,
    },
  };
}

/** Feed of `total` articles, newest = highest id. */
export function articlePage(offset: number, limit: number, total: number) {
  const ids = Array.from({ length: Math.max(0, Math.min(limit, total - offset)) }, (_, i) => total - offset - i);
  return {
    data: ids.map((id) => article(id)),
    meta: { total, offset, limit, 'total-pages': Math.ceil(total / limit) },
    links: offset + limit < total ? { next: `${API}scdapp/articles?page[offset]=${offset + limit}` } : {},
  };
}

export function match(id: number, extra: Record<string, unknown> = {}) {
  return {
    type: 'matches',
    id: String(id),
    attributes: {
      date: '2026-12-13T14:30:00+01:00',
      hasTime: true,
      round: '15. Spieltag',
      matchday: 15,
      projectId: 3,
      season: '2026/27',
      competition: 'Kreisliga B4',
      home: { teamId: 1, name: 'SC Dahenfeld', logo: null, own: true },
      away: { teamId: 50, name: 'TSV Beispielhausen', logo: null, own: false },
      result: null,
      outcome: null,
      status: 'scheduled',
      team: { id: 1, label: '1. Mannschaft', badge: '1.' },
      venue: null,
      reportArticleId: null,
      ...extra,
    },
  };
}

export const navigation = {
  data: {
    type: 'navigation',
    id: 'scd-app',
    attributes: {
      groups: [
        {
          id: 101,
          title: 'SC Dahenfeld',
          icon: '',
          items: [
            {
              id: 201,
              title: 'News',
              icon: 'newspaper-outline',
              heading: '',
              highlight: false,
              type: 'page',
              page: 'news',
            },
            { id: 202, title: 'Veranstaltungen', icon: '', heading: '', highlight: false, type: 'events' },
            { id: 203, title: 'Zukunft', icon: '', heading: '', highlight: false, type: 'hologram' },
          ],
        },
        {
          id: 102,
          title: 'motsch.Arena',
          icon: '',
          items: [
            {
              id: 204,
              title: 'Die Arena',
              icon: '',
              heading: 'motsch.Arena',
              highlight: false,
              type: 'article',
              articleId: 77,
            },
            {
              id: 205,
              title: 'Jetzt buchen',
              icon: '',
              heading: '',
              highlight: true,
              type: 'url',
              url: 'https://booking.example/',
              external: true,
            },
          ],
        },
        { id: 103, title: 'Leer', icon: '', items: [] },
      ],
    },
  },
};

export function teamSummary(id: number, extra: Record<string, unknown> = {}) {
  return {
    id,
    label: id === 1 ? '1. Mannschaft' : '2. Mannschaft',
    badge: id === 1 ? '1.' : '2.',
    name: id === 1 ? 'SC Dahenfeld' : 'SC Dahenfeld II',
    logo: null,
    season: { projectId: 30 + id, season: '2026/27', competition: id === 1 ? 'Kreisliga B4' : 'Kreisliga C' },
    rank: id === 1 ? 1 : 6,
    teams: 15,
    played: 14,
    points: id === 1 ? 36 : 20,
    goalDiff: 65,
    form: ['S', 'S', 'U', 'S', 'S'],
    next: null,
    last: null,
    ...extra,
  };
}

export function rankingDoc(teamId: number, projectId: number, season: string) {
  return {
    data: {
      type: 'rankings',
      id: `${teamId}-${projectId}`,
      attributes: {
        teamId,
        season: { projectId, season, competition: 'Kreisliga B4' },
        matches: 14,
        rows: [
          {
            rank: 1,
            teamId: 1,
            name: 'SC Dahenfeld',
            logo: null,
            played: 14,
            won: 12,
            draw: 0,
            lost: 2,
            goalsFor: 80,
            goalsAgainst: 15,
            goalDiff: 65,
            points: 36,
            own: true,
          },
          {
            rank: 2,
            teamId: 50,
            name: 'TSV Beispielhausen',
            logo: null,
            played: 14,
            won: 12,
            draw: 0,
            lost: 2,
            goalsFor: 50,
            goalsAgainst: 51,
            goalDiff: -1,
            points: 36,
            own: false,
          },
        ],
      },
    },
  };
}
