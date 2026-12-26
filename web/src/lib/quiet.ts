import { day, get, values, type StatKey } from "./store"
import { TODAY, avg, daysAgo, hm, nn, num, parseDay } from "./utils"

/** Something that stands out right now: three days in a row well away from the person's own usual. Rare on purpose, about five times a year.
 *  Worked out on the phone from the days it already has. After "Got it" the same thing stays quiet for a week. */
export type Quiet = { k: string; title: string; now: string; usual: string; tip: string; href: string; color: string }
const RULES: { k: StatKey; way: 1 | -1; least: number; title: string; tip: string; href: string; show: (v: number) => string; unit: string }[] = [
  { k: "rhr", way: 1, least: 3, title: "Your resting heart rate has been higher for 3 days", tip: "Take it easier for a few days. If you feel unwell or it lasts, see a doctor.", href: "stat-health", show: num, unit: " bpm" },
  { k: "hrv", way: -1, least: 0, title: "Your HRV has been lower for 3 days", tip: "Take it easier and protect your sleep. If you feel unwell or it lasts, see a doctor.", href: "stat-hrv", show: num, unit: " ms" },
  { k: "stress", way: 1, least: 8, title: "Your stress has been higher for 3 days", tip: "Try to plan a quiet evening. If you feel unwell or it lasts, talk to a doctor.", href: "stat-stress", show: num, unit: "" },
  { k: "sleep", way: -1, least: 1, title: "You have had 3 short nights in a row", tip: "If you can, go to bed a little earlier tonight.", href: "stat-sleep", show: hm, unit: "" },
]
export function quiet(): Quiet | null {
  const s = get(), hush = s.quiet && daysAgo(parseDay(s.quiet.d)) < 7 ? s.quiet.k : ""
  for (const r of RULES) {
    const from = day(0)[r.k] == null ? 1 : 0, now = nn([0, 1, 2].map((i) => day(from + i)[r.k])) as number[], was = values(r.k, from + 3, from + 31)
    if (r.k === hush || now.length < 3 || was.length < 14) continue
    const m = avg(was), sd = Math.sqrt(avg(was.map((x) => (x - m) ** 2))) || 1, least = r.least || 0.12 * m, off = now.map((x) => (x - m) * r.way)
    if (!off.every((x) => x >= Math.max(1.2 * sd, 0.6 * least)) || avg(off) < Math.max(1.9 * sd, least) || (r.k === "sleep" && avg(now) > 6)) continue
    return { k: r.k, title: r.title, now: now.reverse().map(r.show).join(", ") + r.unit, usual: r.show(m) + r.unit, tip: r.tip, href: r.href, color: "var(--heart)" }
  }
  return null
}
/** Days with sleep or heart data so far, for the first weeks. */
export const learned = () => get().hist.filter((d) => d.date <= TODAY && (d.sleep != null || d.hrv != null || d.rhr != null)).length
export const LEARN = 28
