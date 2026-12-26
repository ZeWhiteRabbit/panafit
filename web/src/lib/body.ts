import { who } from "./account"
import { get, type Weigh } from "./store"
import { daysAgo, parseDay } from "./utils"

// BMI groups for adults of 20 and older follow the CDC: healthy is 18.5 to under 25.
export const LOW = 18.5, HIGH = 25
export const bmi = (kg: number, cm: number) => kg / (cm / 100) ** 2
export const healthy = (cm: number): [number, number] => [Math.ceil(LOW * (cm / 100) ** 2 * 10) / 10, Math.floor((HIGH * (cm / 100) ** 2 - 0.05) * 10) / 10]
export const words = (b: number) => (b < LOW ? "Below the healthy range" : b < HIGH ? "In the healthy range" : b < 30 ? "Above the healthy range" : "Well above the healthy range")
export const last = (w: Weigh[]) => w[w.length - 1]
/** Kilos a week over the last four weeks, from a straight line through the entries. Needs four entries over two weeks. */
export function pace(w: Weigh[]): number | null {
  const p = w.map((x) => [-daysAgo(parseDay(x.date)), x.kg]).filter((x) => x[0] >= -28); if (p.length < 4 || p[p.length - 1][0] - p[0][0] < 14) return null
  const mx = p.reduce((s, x) => s + x[0], 0) / p.length, my = p.reduce((s, x) => s + x[1], 0) / p.length
  return (p.reduce((s, x) => s + (x[0] - mx) * (x[1] - my), 0) / p.reduce((s, x) => s + (x[0] - mx) ** 2, 0)) * 7
}
/** What the coach may see, and only with the person's separate permission: rounded, and without height or dates. */
export function forCoach() {
  const m = who(), { weights: w, weightGoal: g, height: h } = get(); if (!m?.ai || !m.aiWeight || !w.length) return undefined
  const now = last(w).kg, p = pace(w)
  return { nowKg: Math.round(now), goalKg: g ? Math.round(g.kg) : undefined, wants: !g ? undefined : Math.abs(now - g.kg) < 1 ? "stay the same" : now > g.kg ? "lose" : "gain", kgPerWeekLately: p == null ? undefined : +p.toFixed(1), bmiGroup: h && (m.age ?? 0) >= 20 ? words(bmi(now, h)).toLowerCase() : undefined }
}
