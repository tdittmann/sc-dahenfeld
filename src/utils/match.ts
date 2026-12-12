import type { Match, MatchEvent } from '@/models/match';

/** The app team plays at home (from the club's point of view). */
export function isHome(m: Match): boolean {
  if (m.home.own && !m.away.own) return true;
  if (m.away.own && !m.home.own) return false;
  return m.home.own;
}

export const opponent = (m: Match): string => (isHome(m) ? m.away.name : m.home.name);

export const scoreText = (m: Match): string => (m.result ? `${m.result.home}:${m.result.away}` : '');

/** Running score after each goal, from home:away like the score box ("1:0", "1:1" …). */
export function runningScores(events: MatchEvent[]): Map<MatchEvent, string> {
  const out = new Map<MatchEvent, string>();
  let home = 0;
  let away = 0;
  for (const e of events) {
    if (e.type !== 'goal' || !e.side) continue;
    if (e.side === 'home') home++;
    else away++;
    out.set(e, `${home}:${away}`);
  }
  return out;
}
