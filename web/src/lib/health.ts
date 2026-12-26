import { day, get, weekUsual, type Day, type Kind } from "./store"
import { addDays, avg, clamp, hm, key, nn, num, TODAY } from "./utils"

/** The Health Score: the habits of seven days as one number from 0 to 100.
 *  Every part gives 0 to 100 points and has a weight. The score is the weighted average of the parts that have data,
 *  so a missing part never pulls it down. It is worked out on the phone and is not sent or stored anywhere.
 *  Sleep, active minutes and inhaled nicotine use the American Heart Association's Life's Essential 8 tables.
 *  Alcohol uses the weekly bands of the Lancet study of 600,000 drinkers (2018), caffeine and water EFSA's advice.
 *  The weights, and the points for HRV, resting heart rate, stress, pouches, caffeine and water, are our own choice. */
export type Group = "Sleep" | "Movement" | "Recovery" | "Intake"
export type Part = { id: string; name: string; group: Group; weight: number; points: number | null; value: string; none: string; tip: string }
export type Health = { score: number | null; parts: Part[]; days: number }

const table = (v: number, rows: [number, number][], other: number) => rows.find(([from]) => v >= from)?.[1] ?? other
export const sleepPoints = (h: number) => (h >= 10 ? 40 : table(h, [[9, 90], [7, 100], [6, 70], [5, 40], [4, 20]], 0))
export const movePoints = (min: number) => table(min, [[150, 100], [120, 90], [90, 80], [60, 60], [30, 40], [1, 20]], 0)
/** Grams of pure alcohol in seven days. */
export const alcoholPoints = (g: number) => (g <= 0 ? 100 : g <= 100 ? 80 : g <= 200 ? 50 : g <= 350 ? 25 : 0)
/** One day. evening = milligrams from 17:00 on. */
export const caffeinePoints = (mg: number, evening: number) => Math.min(mg <= 400 ? 100 : mg <= 600 ? 50 : 0, evening >= 100 ? 70 : 100)
export const waterPoints = (part: number) => table(part, [[0.8, 100], [0.6, 80], [0.4, 50], [0.2, 25]], 0)
/** One day, by the most harmful product of that day. Nicotine gum is a medicine for stopping, so it costs nothing. */
export const NICOTINE: Record<string, number> = { cigarette: 0, vape: 25, heated: 25, pouch: 50, gum: 100 }

const ENOUGH = 3                                                     // days with data before a part counts
/** ago = 0 is the last seven finished days, 7 is the seven before those. Nights include last night. */
export function health(ago = 0): Health {
  const s = get(), week = Array.from({ length: 7 }, (_, i) => day(ago + 1 + i)), nights = nn(Array.from({ length: 7 }, (_, i) => day(ago + i).sleep))
  const of = (f: (d: Day) => number | undefined) => nn(week.map(f)), some = (v: number[]) => v.length >= ENOUGH, end = key(addDays(TODAY, -ago)), used = (k: Kind) => s.drinks.some((x) => x.kind === k && x.at.slice(0, 10) < end)
  const logged = week.filter((d) => d.alc != null), many = logged.length >= ENOUGH, parts: Part[] = []
  const add = (id: string, name: string, group: Group, weight: number, points: number | null, value: string, none: string, tip: string) => parts.push({ id, name, group, weight, points: points == null ? null : Math.round(clamp(points, 0, 100)), value, none, tip })

  const h = avg(nights)
  add("sleep", "Sleep", "Sleep", 20, some(nights) ? sleepPoints(h) : null, `${hm(h)} a night`, "Needs 3 nights", h >= 9 ? "You sleep longer than most adults need. If you still feel tired, talk to a doctor." : "Aim for 7 to 9 hours. Going to bed 30 minutes earlier is a good start.")
  const min = of((d) => (d.mod == null && d.vig == null ? undefined : (d.mod || 0) + 2 * (d.vig || 0))), sum = min.length ? (min.reduce((a, b) => a + b, 0) / min.length) * 7 : 0
  add("active", "Intensity minutes", "Movement", 20, some(min) ? movePoints(Math.round(sum)) : null, `${num(sum)} in the week`, "Needs 3 days", "Aim for 150 a week. A brisk walk counts, and hard minutes count twice.")
  const st = of((d) => d.steps), goal = s.goals.steps || 8000
  add("steps", "Steps", "Movement", 10, some(st) ? (avg(st) / goal) * 100 : null, `${num(avg(st))} a day`, "Needs 3 days", `Your goal is ${num(goal)} a day. One extra walk helps most.`)
  // a small difference from the usual is only noise, so it costs nothing
  const own = (k: "hrv" | "rhr" | "stress"): [number[], number | null] => [of((d) => d[k]), weekUsual(k, ago)]
  const [hv, hu] = own("hrv"), [rv, ru] = own("rhr"), [sv, su] = own("stress"), learn = "Still learning your usual", rest = "Your body is working harder than usual. A few easy days and good sleep help."
  add("hrv", "HRV", "Recovery", 8, some(hv) && hu ? 100 - Math.max(0, (hu - avg(hv)) / hu - 0.03) * 300 : null, `${num(avg(hv))} ms, usual ${num(hu ?? 0)}`, learn, rest)
  add("rhr", "Resting heart rate", "Recovery", 7, some(rv) && ru ? 100 - Math.max(0, avg(rv) - ru - 1) * 10 : null, `${num(avg(rv))} bpm, usual ${num(ru ?? 0)}`, learn, rest)
  add("stress", "Stress", "Recovery", 5, some(sv) && su ? 100 - Math.max(0, avg(sv) - su - 2) * 5 : null, `${num(avg(sv))}, usual ${num(su ?? 0)}`, learn, "Your stress is above your usual. Short breaks and quiet evenings help.")
  const nic = logged.filter((d) => (d.nic ?? 0) > 0), free = logged.length - nic.length, not = "Not counted, nothing logged"
  if (used("nicotine") || !s.todayHide.includes("nicotine")) add("nicotine", "Nicotine", "Intake", 15, used("nicotine") && many ? avg(logged.map((d) => d.nicp ?? 100)) : null, !nic.length ? "None this week" : `${free} of ${logged.length} days without`, not, "Every day without smoking or vaping lifts your score. A pharmacist or doctor can help you stop.")
  const g = logged.reduce((q, d) => q + (d.alc ?? 0), 0)
  add("alcohol", "Alcohol", "Intake", 8, used("alcohol") && (many || g > 0) ? alcoholPoints(g) : null, g ? `${+(g / 10).toFixed(1)} drinks in the week` : "None this week", not, "Less is better. Full points are for a week without.")
  const eve = logged.some((d) => (d.eve ?? 0) >= 100)
  add("caffeine", "Caffeine", "Intake", 4, used("caffeine") && many ? avg(logged.map((d) => caffeinePoints(d.caf ?? 0, d.eve ?? 0))) : null, `${num(avg(logged.map((d) => d.caf ?? 0)))} mg a day`, not, eve ? "Try to have your last coffee before 5 pm." : "Try to stay under 400 mg a day.")
  const full = s.goals.water || 2000, w = of((d) => d.water)
  add("water", "Water", "Intake", 3, some(w) ? avg(w.map((x) => waterPoints(x / full))) : null, `${(avg(w) / 1000).toFixed(1)} L a day`, w.length ? "Needs 3 days" : not, "Keep a glass or bottle close during the day.")

  const known = parts.filter((p) => p.points != null), all = known.reduce((q, p) => q + p.weight, 0), body = known.some((p) => p.group !== "Intake")
  return { score: body && all >= 20 ? Math.round(known.reduce((q, p) => q + p.weight * p.points!, 0) / all) : null, parts, days: Math.max(nights.length, st.length, min.length) }
}
/** The bands the American Heart Association uses for its own score. */
export const word = (n: number) => (n >= 80 ? "Strong" : n >= 50 ? "Fair" : "Low")
/** What would lift the score most. */
export const best = (h: Health) => h.parts.filter((p) => p.points != null && p.points < 100).sort((a, b) => b.weight * (100 - b.points!) - a.weight * (100 - a.points!))[0]
export const lift = (h: Health, p: Part) => Math.round((p.weight * (100 - p.points!)) / h.parts.filter((x) => x.points != null).reduce((q, x) => q + x.weight, 0))
export const GROUPS: { name: Group; color: string }[] = [{ name: "Sleep", color: "var(--sleep)" }, { name: "Movement", color: "var(--steps)" }, { name: "Recovery", color: "var(--hrv)" }, { name: "Intake", color: "var(--water)" }]
/** One group's own points, for the small bars. */
export function groupPoints(h: Health, g: Group): number | null {
  const l = h.parts.filter((p) => p.group === g && p.points != null), w = l.reduce((q, p) => q + p.weight, 0)
  return w ? Math.round(l.reduce((q, p) => q + p.weight * p.points!, 0) / w) : null
}
