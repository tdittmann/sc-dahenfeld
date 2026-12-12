/** Compares "7.0.10" with "7.1" numerically: < 0, 0, > 0. Non-numeric parts count as 0. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((x) => Number.parseInt(x, 10) || 0);
  const pb = b.split('.').map((x) => Number.parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

export type UpdateNeed = 'none' | 'optional' | 'required';

/** Below the minimum → required (no "Später"); below the latest → optional. */
export function updateNeed(current: string, latest: string, minimum: string | null): UpdateNeed {
  if (!current || !latest) return 'none';
  if (minimum && compareVersions(current, minimum) < 0) return 'required';
  return compareVersions(current, latest) < 0 ? 'optional' : 'none';
}
