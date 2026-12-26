/** Ticks off planned sessions from recorded workouts. insights.py has the same rules: change both together.
 *  A workout counts when it is the same sport (yoga, Pilates and mobility count for each other), at least half the planned time, in the same week and at most
 *  two days from the plan. Same-day matches go first, each workout counts once, and a session still to come
 *  is never ticked by an earlier workout. */
import { kin } from "./sports"
export type Planned = { day: number; sport: string; minutes: number }
export type Did = { id: number; day: number; sport: string; min: number }      // day: 0 = Monday of the same week
export function matchWeek(plan: Planned[], did: Did[], today: number): Record<number, number> {
  const pairs: [number, number, number, number][] = []
  for (const p of plan) for (const a of did) {
    const gap = Math.abs(a.day - p.day)
    if (kin(a.sport, p.sport) && a.min >= p.minutes / 2 && gap <= 2 && p.day <= today && a.day <= today) pairs.push([gap, p.day, a.day, a.id])
  }
  pairs.sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || x[3] - y[3])
  const out: Record<number, number> = {}, used = new Set<number>()
  for (const [, d, , id] of pairs) if (!(d in out) && !used.has(id)) { out[d] = id; used.add(id) }
  return out
}
