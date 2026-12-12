import type { Match } from '@/models/match';
import type { SquadPlayer } from '@/models/team';

/** Upcoming (soonest first) and played/finished (newest first) matches of a team. */
export function splitMatches(matches: Match[]): { upcoming: Match[]; results: Match[] } {
  const time = (m: Match) => (m.date ? Date.parse(m.date) : 0);
  const done = (m: Match) => m.status === 'finished' || m.status === 'cancelled' || m.status === 'pending';
  return {
    upcoming: matches.filter((m) => !done(m)).sort((a, b) => time(a) - time(b)),
    results: matches.filter(done).sort((a, b) => time(b) - time(a)),
  };
}

/** Squad grouped by position in server order (the server sorts by position). */
export function groupByPosition(players: SquadPlayer[], other: string): { position: string; players: SquadPlayer[] }[] {
  const groups: { position: string; players: SquadPlayer[] }[] = [];
  for (const p of players) {
    const position = p.position || other;
    const group = groups.find((g) => g.position === position);
    if (group) group.players.push(p);
    else groups.push({ position, players: [p] });
  }
  return groups;
}

/** "Max Mustermann" → "MM" for the avatar placeholder. */
export function initials(first: string, last: string, name = ''): string {
  const parts = first || last ? [first, last] : name.split(/\s+/);
  return parts
    .filter(Boolean)
    .map((p) => p[0]!.toUpperCase())
    .slice(0, 2)
    .join('');
}

/** Roman badge for the avatar of the 2nd/3rd team ("2." → "II"); else the label's first letter. */
export function teamMark(badge: string, label: string): string {
  const n = Number.parseInt(badge, 10);
  if (n >= 1 && n <= 5) return ['I', 'II', 'III', 'IV', 'V'][n - 1]!;
  return (label[0] ?? '').toUpperCase();
}
