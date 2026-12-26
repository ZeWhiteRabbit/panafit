import { BASE, DISTANCE, lower, renamed, sportOf } from "./sports"
import { useSyncExternalStore } from "react"
import { call, personal, setMe, who } from "./account"
import { matchWeek } from "./match"
import { NICOTINE } from "./health"
import { SERVICES } from "./sources"
import { TODAY, addDays, avg, clamp, daysAgo, hm, key, monday, nn, parseDay, DOW, weekday } from "./utils"

declare global { interface Window { FIT_SERVER?: number; claude?: any } }

export type Day = { date: Date; sleep?: number; deep?: number; own?: number; hrv?: number; rhr?: number; stress?: number; steps?: number; act?: number; rest?: number; mod?: number; vig?: number; battery?: number; bmax?: number; water?: number; caf?: number; alc?: number; eve?: number; nic?: number; nicp?: number }
export type StatKey = keyof Omit<Day, "date">
export type Act = { id: number; date: Date; type: string; sport: string; title: string; min: number; hr: number; max: number; km: number; cal: number; load: number }
export type Session = { day: number; sport: string; title: string; minutes: number; level: string; steps: string[] }
export type Plan = { name: string; summary: string; start: string; weeks: { focus: string; sessions: Session[] }[] }
export type Insight = { id: number; made: string; fb: "yes" | "no" | null; kind: string; area: "Health" | "Training"; title: string; text: string; tip: string; based: string; sure: string; stage?: number; short?: string; news?: string; first?: string; checked?: string; gone?: string; live?: boolean; unit: string; why: string; change: string; care: string; bars: { label: string; value: number; n: string }[] }

export type Kind = "water" | "caffeine" | "alcohol" | "nicotine"
/** n is millilitres of water, milligrams of caffeine, grams of pure alcohol, or how many times nicotine was used. what is the nicotine product. */
export type Drink = { id: number; at: string; kind: Kind; n: number; what?: string }
export type Weigh = { date: string; kg: number }
/** one: only one of the signals of the night is known. */
type Ready = { score: number | null; parts: { name: string; max: number; share: number | null; value: string }[]; ratio: number | null; head: string; why: string; one?: boolean }
type Saved = { days: number; done: Record<string, 0 | 1>; sports: string[]; goals: Record<string, number>; plan: Plan | null; planPrev: Plan | null; draft: Plan | null; seen: number; goal: string; event: string; limit: number; around: string; theme: string; maxhr: number; height: number; weightGoal: { kg: number; from: number; d: string } | null; quiet: { k: string; d: string } | null; planAnswer: string | null; ready: { d: string; r: Ready } | null; todayOrder: string[]; todayHide: string[]; goalOrder: string[]; news: string }
/** One small change to one week of the plan, suggested on a Sunday. change is null when the plan fits. */
export type PlanCheck = { made: string; week: string; start: string; change: { text: string; day: number; old: Partial<Session>; new: Session | null; why: string } | null }
export type Chat = { id: number; at: number; q: string; a: string }
type State = Saved & { weights: Weigh[]; drinks: Drink[]; hist: Day[]; acts: Act[]; insights: Insight[]; week: { made: string; text: string } | null; planCheck: PlanCheck | null; chat: Chat[]; server: boolean; ownActs: boolean; coach: boolean; of: string; hasData: boolean; synced: number | null; /** Services whose data is shown. */ from: string[]; status: { state: string; error: string }; note: string }

/** Cards that wait in the list until someone switches them on. */
export const HIDDEN = ["nicotine"]
const DEFAULTS: Saved = { days: 4, done: {}, sports: [...BASE], goals: { int: 150, steps: 10000, acal: 500, n: 4 }, plan: null, planPrev: null, draft: null, seen: 0, goal: "", event: "", limit: 90, around: "", theme: "", maxhr: 0, height: 0, weightGoal: null, quiet: null, planAnswer: null, ready: null, todayOrder: [], todayHide: [...HIDDEN], goalOrder: [], news: "" }
let state = { ...DEFAULTS, hist: [], acts: [], insights: [], weights: [], drinks: [], chat: [], from: [], planCheck: null } as unknown as State
const subs = new Set<() => void>()
export const get = () => state
export const useStore = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, get)
const patch = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach((f) => f()) }

/** Follows the phone unless the person chose light or dark. */
const dress = () => { const r = document.documentElement; if (state.theme) r.dataset.theme = state.theme; else delete r.dataset.theme }
const local = {
  get: (k: string) => { try { return JSON.parse(localStorage.getItem("fit." + k) ?? "null") } catch { return null } },
  set: (k: string, v: unknown) => { try { localStorage.setItem("fit." + k, JSON.stringify(v)) } catch { /* private window */ } },
}
export const post = (u: string, b: unknown) => fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).then((r) => { if (r.status === 401 && !personal) setMe(null); return r })

/** Changes a saved setting here and, with an account, for every device. */
export const save = <K extends keyof Saved>(k: K, v: Saved[K]) => saveAll({ [k]: v } as unknown as Partial<Saved>)
/** Several settings in one go, so they are kept or lost together. */
export function saveAll(o: Partial<Saved>) {
  patch({ ...o, note: "" })
  if ("theme" in o) dress()
  if (!state.server) return Object.entries(o).forEach(([k, v]) => local.set(k, v))
  post("/api/state", o).then((r) => { if (!r.ok) throw 0 }).catch(() => patch({ note: "That change was not saved. Check your connection and try again." }))
}
export function feedback(id: number, fb: Insight["fb"]) {
  const insights = state.insights.map((i) => (i.id === id ? { ...i, fb } : i))
  patch({ insights, note: "" })
  if (!state.server) return local.set("fb", Object.fromEntries(insights.map((i) => [i.id, i.fb])))
  post("/api/insight", { id, fb }).then((r) => { if (!r.ok) throw 0 }).catch(() => patch({ note: "Your feedback was not saved. Check your connection and try again." }))
}

const toAct = (a: any): Act => ({ ...a, sport: sportOf(a.type), load: Math.round(a.min * clamp(((a.hr || 120) - 80) / 25, 0.3, 4)) })

/** One weight a day; null removes it. */
export function setWeight(date: string, kg: number | null, first = false) {
  if (first && !state.server && kg != null && !local.get("weights") && state.weights.length) {      // preview only: move the example history to the weight just entered
    const by = kg - state.weights[state.weights.length - 1].kg
    patch({ weights: state.weights.map((x) => ({ ...x, kg: Math.round((x.kg + by) * 10) / 10 })) })
  }
  patch({ weights: [...state.weights.filter((x) => x.date !== date), ...(kg == null ? [] : [{ date, kg }])].sort((a, b) => (a.date < b.date ? -1 : 1)), note: "" })
  if (!state.server) return local.set("weights", state.weights)
  post("/api/weight", { date, kg }).then((r) => { if (!r.ok) throw 0 }).catch(() => patch({ note: "That weight was not saved. Check your connection and try again." }))
}
/** A night typed in by hand, in hours; null removes it. */
export function setSleep(date: string, hours: number | null) {
  patch({ hist: state.hist.map((d) => (key(d.date) !== date ? d : hours == null ? (d.own ? { ...d, sleep: undefined, own: undefined } : d) : { ...d, sleep: hours, deep: undefined, own: 1 })), note: "" })
  if (date === key(TODAY) && state.ready?.d === date) { patch({ ready: null }); settle(); if (!state.ready) save("ready", null) } else settle()      // a corrected night changes today's score
  if (!state.server) return local.set("sleep", { ...(local.get("sleep") ?? {}), [date]: hours })
  post("/api/sleep", { date, hours }).then((r) => { if (!r.ok) throw 0 }).catch(() => patch({ note: "That night was not saved. Check your connection and try again." }))
}
const COLUMN = { water: "water", caffeine: "caf", alcohol: "alc", nicotine: "nic" } as const
/** Adds the drinks up into each day. A day counts as "none" only when something else was logged on it. */
function fold(hist: Day[], drinks: Drink[]): Day[] {
  const by: Record<string, { water: number; caf: number; alc: number; eve: number; nic: number; nicp: number }> = {}
  for (const x of drinks) { const d = (by[x.at.slice(0, 10)] ??= { water: 0, caf: 0, alc: 0, eve: 0, nic: 0, nicp: 100 }); d[COLUMN[x.kind]] += x.n
    if (x.kind === "caffeine" && x.at.slice(11, 13) >= "17") d.eve += x.n
    if (x.kind === "nicotine") d.nicp = Math.min(d.nicp, NICOTINE[x.what ?? ""] ?? 0) }
  return hist.map((d) => { const x = by[key(d.date)]; return { ...d, water: x?.water || undefined, caf: x?.caf, alc: x?.alc, eve: x?.eve, nic: x?.nic, nicp: x?.nicp } })
}
const setDrinks = (drinks: Drink[], note = "") => { patch({ drinks, hist: fold(state.hist, drinks), note }); if (!state.server) local.set("drinks", drinks) }
let temp = 0
export function addDrink(at: string, kind: Kind, n: number, what?: string) {
  const id = --temp, put = [...state.drinks, { id, at, kind, n, ...(what ? { what } : {}) }].sort((a, b) => (a.at < b.at ? -1 : 1))
  if (!state.server) return setDrinks(put.map((x) => (x.id === id ? { ...x, id: Date.now() } : x)))
  setDrinks(put)
  post("/api/drink", { at, kind, n, what }).then(async (r) => { const j = await r.json(); if (!r.ok) throw 0; setDrinks(state.drinks.map((x) => (x.id === id ? { ...x, id: j.id } : x))) })
    .catch(() => setDrinks(state.drinks.filter((x) => x.id !== id), "That was not saved. Check your connection and try again."))
}
export function removeDrink(x: Drink) {
  setDrinks(state.drinks.filter((d) => d.id !== x.id))
  if (state.server && x.id > 0) post("/api/drink", { remove: x.id }).then((r) => { if (!r.ok) throw 0 }).catch(() => setDrinks([...state.drinks, x].sort((a, b) => (a.at < b.at ? -1 : 1)), "That was not removed. Check your connection and try again."))
}
/** Example drinks for the preview: the same every time. */
function sampleDrinks(): Drink[] {
  const out: Drink[] = [], add = (d: number, t: string, kind: Kind, n: number, what?: string) => out.push({ id: out.length + 1, at: `${key(addDays(TODAY, -d))}T${t}`, kind, n, ...(what ? { what } : {}) })
  for (let d = 120; d >= 0; d--) {
    const r = (k: number) => Math.abs(Math.sin(d * 12.9898 + k * 78.233) * 43758.5453) % 1, wd = addDays(TODAY, -d).getDay()
    add(d, "07:40", "caffeine", 96); add(d, "08:10", "water", 250)
    if (d) { for (const t of ["10:15", "12:40", "15:05", "17:30", "19:20", "20:45"]) if (r(+t.slice(0, 2)) > 0.22) add(d, t, "water", r(+t.slice(3)) > 0.7 ? 500 : 250); if (r(1) > 0.35) add(d, "11:10", "caffeine", 63); if (r(2) > 0.68) add(d, "15:30", "caffeine", 63); if ((wd === 5 || wd === 6) && r(3) > 0.3) { add(d, "20:30", "alcohol", 14); if (r(4) > 0.6) add(d, "21:40", "alcohol", 14) } }
    else { add(d, "10:15", "water", 500); add(d, "11:10", "caffeine", 63); add(d, "12:40", "water", 250) }
  }
  return out
}
const sampleWeights = (): Weigh[] => Array.from({ length: 52 }, (_, i) => ({ date: key(addDays(TODAY, -(51 - i) * 7 - 1)), kg: Math.round((82.4 - i * 0.075 + Math.sin(i * 1.7) * 0.5 + Math.cos(i * 0.6) * 0.4) * 10) / 10 }))
const tidy = (s: { sports?: string[] }) => (s.sports ? { sports: [...new Set(s.sports.map(renamed))] } : {})
/** The preview has no server, so it shows what a Sunday check looks like for the plan that is in use. */
export function samplePlan(p: Plan): PlanCheck {
  const sunday = addDays(TODAY, -TODAY.getDay()), mon = addDays(sunday, 1), n = Math.round((mon.getTime() - parseDay(p.start).getTime()) / 6048e5), s = p.weeks[n]?.sessions ?? [], free = [6, 5, 4, 3, 2, 1, 0].find((d) => !s.some((x) => x.day === d)), x = s.find((q) => addDays(mon, q.day) >= TODAY && free != null && free > q.day)
  return { made: key(sunday), week: key(mon), start: p.start, change: x && free != null ? { text: `Move ${x.title} from ${weekday(addDays(mon, x.day))} to ${weekday(addDays(mon, free))}`, day: x.day, old: x, new: { ...x, day: free }, why: `You often train on ${weekday(addDays(mon, free))}s, and rarely on ${weekday(addDays(mon, x.day))}s.` } : null }
}
export function keepChat(c: Chat) { const chat = [...state.chat.filter((x) => x.id !== c.id), c].slice(-40); patch({ chat }); if (!state.server) local.set("chat", chat) }
export async function clearChat() {
  if (state.server) { const r = await post("/api/chat", { clear: true }).catch(() => null); if (!r?.ok) return patch({ note: "Your chat was not deleted. Check your connection and try again." }) } else local.set("chat", [])
  patch({ chat: [], note: "" })
}
export async function load() {
  if (window.FIT_SERVER) {
    const r = await fetch("/api/data?today=" + key(new Date()))
    if (r.status === 401 && !personal) return setMe(null)
    if (!r.ok || !(r.headers.get("content-type") || "").includes("json")) throw new Error("no data")
    const j = await r.json(), drinks: Drink[] = (j.intake ?? []).map(([id, at, kind, n, what]: [number, string, Kind, number, string?]) => ({ id, at, kind, n, what }))
    patch({
      ...DEFAULTS, ...j.state, server: true, ownActs: true, coach: j.coach, synced: j.synced, from: j.from ?? [], status: j.status, week: j.week, planCheck: j.planCheck ?? null, chat: j.chat ?? [], note: "", weights: j.weights ?? [], of: who()?.email ?? "", hasData: j.hasData ?? true,
      ...tidy(j.state ?? {}), drinks, hist: fold(j.days.map((d: any) => ({ ...d, date: parseDay(d.date) })), drinks), insights: j.insights,
      acts: j.acts.map((a: any) => toAct({ ...a, date: new Date(a.date) })),
    })
  } else {
    const j = await (await fetch("./sample.json")).json()
    const own_: Record<string, number | null> = local.get("sleep") ?? {}, n = j.days.length, own = local.get("acts"), fb = local.get("fb") || {}
    const saved = Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, local.get(k) ?? (DEFAULTS as any)[k]])) as Saved
    const sunday = addDays(TODAY, -((TODAY.getDay()) % 7)), drinks: Drink[] = local.get("drinks") ?? sampleDrinks()
    patch({
      ...saved, ...tidy(saved), seen: local.get("seen") ?? j.seen ?? 0, drinks, server: false, ownActs: !!own, coach: who()?.ai ?? false, weights: local.get("weights") ?? sampleWeights(), of: who()?.email ?? "", hasData: true, synced: null, from: SERVICES.filter((x) => x.id === who()?.tracker).map((x) => x.from), status: { state: "", error: "" }, note: "",
      hist: fold(j.days.map((row: any[], i: number) => { const date = addDays(TODAY, i - n + 1), mine = own_[key(date)]; return { date, ...Object.fromEntries(j.keys.map((k: string, c: number) => [k, row[c]])), ...(mine ? { sleep: mine, deep: undefined, own: 1 } : {}) } }), drinks),
      acts: own ? own.map((a: any, i: number) => toAct({ cal: 0, ...a, id: a.id ?? i + 1, date: new Date(a.date) })) : j.acts.map((a: any) => toAct({ ...a, date: new Date(addDays(TODAY, -a.date).getTime() + 7.17 * 36e5) })),
      insights: j.insights.map((x: any) => ({ ...x, made: key(addDays(sunday, -7 * x.back)), first: key(addDays(sunday, -7 * x.since)), checked: key(sunday), ...(x.over != null ? { gone: key(addDays(sunday, -7 * x.over)) } : {}), fb: fb[x.id] ?? null })),
      week: { made: key(sunday), text: j.week }, chat: local.get("chat") ?? [], planCheck: null,
    })
  }
  settle()
}
// ---- numbers used in more than one place
export const day = (ago: number): Day => state.hist[state.hist.length - 1 - ago] ?? { date: addDays(TODAY, -ago) }
export const values = (k: StatKey, from: number, to: number) => nn(Array.from({ length: to - from }, (_, i) => day(from + i)[k])) as number[]
export const usual = (k: StatKey) => avg(values(k, 1, 28))
/** The normal of the four weeks before a given week, or null while there is too little to say. */
export const weekUsual = (k: StatKey, ago: number) => { const v = values(k, ago + 8, ago + 36); return v.length >= 7 ? avg(v) : null }
export const total = (d: Day) => (d.act == null && d.rest == null ? undefined : (d.act || 0) + (d.rest || 0))
const between = (a: number, b: number) => state.acts.filter((x) => { const n = daysAgo(x.date); return n >= a && n < b })
export const loadSum = (a: number, b: number) => between(a, b).reduce((s, x) => s + x.load, 0)
export const weekActs = () => between(0, DOW + 1)
export const intensity = (ago: number): [number, number] => { const d = day(ago); return [d.mod || 0, (d.vig || 0) * 2] }
export function weekIntensity(w: number): [number, number] {
  const r: [number, number] = [0, 0]
  for (let n = w ? DOW + 1 + (w - 1) * 7 : 0; n <= DOW + w * 7; n++) { const x = intensity(n); r[0] += x[0]; r[1] += x[1] }
  return r
}

export const loadRatio = () => { const base = loadSum(7, 35) / 4; return base ? loadSum(0, 7) / base : 1 }
/** In PanaFit the score is set once a day, when the night's sleep has arrived. So the plan does not move under you later. */
function settle() {
  dress()
  if (personal || day(0).sleep == null || state.ready?.d === key(TODAY)) return
  const r = readiness(); if (r.score != null) save("ready", { d: key(TODAY), r })
}
/** Asks the server whether anything new arrived, and loads it only then. */
let seenMark = "", told: (version?: string, notice?: string) => void = () => {}
export const onHeard = (f: typeof told) => { told = f }
export async function refresh() {
  if (personal || !state.server) return
  try { const { version, notice, ...f } = await call("/api/fresh"), m = JSON.stringify(f); told(version, notice); if (seenMark && m !== seenMark) await load(); seenMark = m } catch { /* offline: try again next time */ }
}
export function readiness(): Ready {
  if (!personal && state.ready?.d === key(TODAY)) return state.ready.r
  return ready(0, trained(0))
}
/** The training of the last seven days against the four weeks before, or null while there is no usual yet. */
function trained(ago: number): number | null {
  const base = loadSum(ago + 8, ago + 36) / 4
  return !ago ? (loadSum(7, 35) && state.acts.some((a) => daysAgo(a.date) >= 21) ? loadRatio() : null) : base && state.acts.some((a) => daysAgo(a.date) >= ago + 21) ? loadSum(ago + 1, ago + 8) / base : null
}
/** An earlier day, worked out the way it stood that morning: without that day's own training. */
export const readyOn = (ago: number) => ready(ago, trained(ago)).score
function ready(ago: number, ratio: number | null): Ready {
  const d = day(ago), hrv = avg(values("hrv", ago + 1, ago + 28)), rhr = avg(values("rhr", ago + 1, ago + 28))
  // Body energy already holds sleep, HRV, stress and activity. So it takes its points from the others instead of adding to them.
  // Sleep, HRV and body energy each have more than 25 points: a very bad value of one of them alone is enough for "not today".
  // Without body energy, because the tracker does not know it, the others count as before.
  const energy = values("bmax", ago, ago + 28).length > 0, most = energy ? { sleep: 28, hrv: 26, rhr: 8, train: 12 } : { sleep: 35, hrv: 30, rhr: 15, train: 20 }
  const night = [
    { name: "Sleep", max: most.sleep, share: d.sleep == null ? null : clamp((d.sleep - 4) / 3.5, 0, 1), value: d.sleep ? hm(d.sleep) : "" },
    { name: "HRV", max: most.hrv, share: d.hrv == null || !hrv ? null : clamp(1 - ((hrv - d.hrv) / hrv) * 3, 0, 1), value: `${d.hrv} ms` },
    ...(energy ? [{ name: "Body energy", max: 26, share: d.bmax == null ? null : clamp((d.bmax - 25) / 60, 0, 1), value: `${d.bmax} at its highest` }] : []),
    { name: "Resting heart rate", max: most.rhr, share: d.rhr == null || !rhr ? null : clamp(1 - (d.rhr - rhr) / 10, 0, 1), value: `${d.rhr} bpm` },
  ]
  const parts: Ready["parts"] = [...night,
    { name: "Recent training", max: most.train, share: ratio == null ? null : clamp((1.8 - ratio) / 0.7, 0, 1), value: ratio == null ? "" : `${Math.round(ratio * 100)}% of usual` },
  ]
  const known = parts.filter((p) => p.share != null)
  // one bad signal is enough to hold somebody back, but one good signal is not enough to send them out for a hard session
  const n = night.filter((p) => p.share != null).length, sum = !n ? null : Math.round((known.reduce((s, p) => s + p.max * p.share!, 0) / known.reduce((s, p) => s + p.max, 0)) * 100), one = n === 1, score = one && sum! >= 75 ? null : sum
  const low = [...known].sort((a, b) => b.max * (1 - b.share!) - a.max * (1 - a.share!))[0]
  const head = score == null ? (one ? "One signal is not enough for a score" : "No sleep data for last night yet") : score >= 75 ? "Good day to push" : score >= 50 ? "Keep it easy today" : "Take a rest day"
  const why = score == null && one ? `Your ${known[0].name === "HRV" ? "HRV" : known[0].name.toLowerCase()} looks good, but one signal alone cannot say that you are ready for hard training. ${d.hrv == null && d.rhr == null ? "A score also needs your HRV or resting heart rate from a tracker." : "The score starts when your usual values are known."}` : score == null ? personal ? "Sync your watch with its phone app. The numbers follow after the next update." : "It needs last night's sleep, HRV or resting heart rate. These arrive by themselves once your tracker is connected." : score >= 90 ? "All your signals are close to normal." : `${low.name} is holding you back most: ${low.value}.`
  return { score, parts, ratio, head, why, one }
}

// ---- goals
export type GoalDef = { name: string; unit: string; per: "day" | "week"; now: () => number; hist?: (ago: number) => number | undefined }
export const GOALS: Record<string, GoalDef> = {
  int: { name: "Intensity minutes", unit: "min", per: "week", now: () => { const [a, b] = weekIntensity(0); return a + b } },
  n: { name: "Workouts", unit: "", per: "week", now: () => weekActs().length + byHand().length },
  steps: { name: "Steps", unit: "", per: "day", now: () => day(0).steps || 0, hist: (n) => day(n).steps },
  acal: { name: "Active calories", unit: "kcal", per: "day", now: () => day(0).act || 0, hist: (n) => day(n).act },
  sleep: { name: "Sleep", unit: "h", per: "day", now: () => +(day(0).sleep || 0).toFixed(1), hist: (n) => day(n).sleep },
  water: { name: "Water", unit: "ml", per: "day", now: () => day(0).water || 0, hist: (n) => day(n).water },
  ...Object.fromEntries(DISTANCE.map((s) => ["km" + s, { name: `${s} distance`, unit: "km", per: "week", now: () => +weekActs().filter((a) => a.sport === s).reduce((q, a) => q + a.km, 0).toFixed(1) } as GoalDef])),
}

/** The goals on screen, in the person's own order. Weight has no number here; it counts as listed until it is taken off. */
export function goalKeys(): string[] {
  const own = Object.keys(state.goals).filter((k) => GOALS[k]), o = state.goalOrder
  if (!o.length) return [...own.filter((k) => k === "int"), ...(personal ? [] : ["weight"]), ...own.filter((k) => k !== "int")]
  return [...o.filter((k) => own.includes(k) || k === "weight"), ...own.filter((k) => !o.includes(k))]
}
/** What someone does lately, a day or a week, over the last four weeks. */
export function state4weeks(k: string): number | null {
  if (k === "int") return avg([1, 2, 3, 4].map((w) => weekIntensity(w).reduce((a, b) => a + b, 0)))
  if (k === "n") return (between(DOW + 1, DOW + 29).length + [1, 2, 3, 4].reduce((q, w) => q + byHand(-w).length, 0)) / 4
  if (k.startsWith("km")) return between(DOW + 1, DOW + 29).filter((a) => a.sport === k.slice(2)).reduce((q, a) => q + a.km, 0) / 4
  const v = nn(Array.from({ length: 28 }, (_, i) => GOALS[k].hist?.(i + 1))); return v.length ? avg(v) : null
}
// ---- the week shown in Plan
const EASY: Record<string, number> = { Walk: 60, Run: 40, Swim: 30, Cycle: 60, SUP: 45, Kayak: 45, Hike: 75 }
const LONG: Record<string, number> = { Hike: 150, Cycle: 120, Run: 75, SUP: 90, Kayak: 90, Walk: 90, Swim: 50 }
const QUALITY: Record<string, [string, number, string[]]> = {
  Run: ["Tempo run", 35, ["10 min easy", "15 min steady-hard", "10 min easy"]], Cycle: ["Bike intervals", 57, ["15 min easy", "4 × 5 min hard, 3 min easy between", "13 min easy"]],
  Swim: ["Swim intervals", 35, ["300 m easy", "8 × 50 m fast, 30 s rest", "200 m easy"]], SUP: ["SUP intervals", 42, ["10 min easy", "6 × 2 min hard, 2 min easy between", "8 min easy"]], Kayak: ["Kayak intervals", 42, ["10 min easy", "6 × 2 min hard, 2 min easy between", "8 min easy"]],
  Hike: ["Hilly hike", 60, ["60 min on a route with steady climbs"]], Walk: ["Brisk walk", 45, ["10 min easy", "6 × 3 min fast, 2 min easy between", "5 min easy"]],
}
const LAYOUT: Record<number, Record<number, string>> = { 3: { 1: "q", 3: "e", 5: "l" }, 4: { 1: "q", 2: "e", 4: "e", 5: "l" }, 5: { 0: "e", 1: "q", 2: "e", 4: "e", 5: "l" }, 6: { 0: "e", 1: "q", 2: "e", 3: "e", 4: "e", 5: "l" } }
const talk = ["Easy enough to talk in full sentences"], noun = (s: string) => (s === "Cycle" ? "ride" : s === "SUP" || s === "Kayak" ? `${lower(s)} session` : s.toLowerCase())
/** Sports without their own recipe, such as tennis or yoga, get an ordinary session. */
const SHORT: Record<string, number> = { Breathwork: 10, HIIT: 25, "Jump rope": 20, Stairs: 25, Mobility: 20, Yoga: 40, Pilates: 40, Strength: 40 }, CALM = ["Breathwork", "Mobility", "Yoga", "Pilates", "Archery"]
function plain(day: number, sport: string, weekend: boolean, gentle: boolean, cap: number): Session {
  const calm = CALM.includes(sport), most = SHORT[sport] ?? (weekend ? 75 : 60), minutes = weekend ? most : Math.min(most, cap)
  return { day, sport, title: weekend ? `Weekend ${lower(sport)}` : sport, minutes, level: gentle || calm ? "easy" : "moderate", steps: calm ? ["Slow and comfortable, no forcing"] : gentle ? ["Start with an easy warm-up", "Keep it light and stop if anything hurts"] : ["Start with an easy warm-up", "The main part at an effort you can keep up", "Finish with a few easy minutes"] }
}
/** The first week, before there is a real plan. A note about an injury or a calmer goal keeps everything easy. */
export function starter(): Session[] {
  const gentle = !!state.around || state.goal === "recover" || state.goal === "data", cap = state.limit
  const mine = state.sports.length ? state.sports : BASE, first = (o: string[], or: number) => o.find((x) => mine.includes(x)) ?? mine[or % mine.length]
  const q = first(["Run", "Swim", "Cycle", "SUP", "Kayak", "Hike", "Walk"], 0), l = first(["Hike", "Cycle", "SUP", "Kayak", "Run", "Walk", "Swim"], 1)
  let rest = mine.filter((x) => x !== q && x !== l); if (!rest.length) rest = mine
  let i = 0
  return Object.entries(LAYOUT[state.days] ?? LAYOUT[4]).map(([d, k]) => {
    const pick = k === "q" ? q : k === "l" ? l : rest[i++ % rest.length]
    if (!BASE.includes(pick)) return plain(+d, pick, k === "l", gentle, cap)
    if (k === "q" && (gentle || QUALITY[q][1] > cap)) return { day: +d, sport: q, title: `Easy ${noun(q)}`, minutes: Math.min(EASY[q], cap), level: "easy", steps: talk }
    if (k === "q") return { day: +d, sport: q, title: QUALITY[q][0], minutes: QUALITY[q][1], level: "hard", steps: QUALITY[q][2] }
    if (k === "l" && gentle) return { day: +d, sport: l, title: `Weekend ${noun(l)}`, minutes: EASY[l], level: "easy", steps: talk }
    if (k === "l") return { day: +d, sport: l, title: `Long ${noun(l)}`, minutes: LONG[l], level: "easy", steps: talk }
    const s = pick
    return { day: +d, sport: s, title: `Easy ${noun(s)}`, minutes: +d < 5 ? Math.min(EASY[s], cap) : EASY[s], level: "easy", steps: talk }
  })
}
export const planWeek = (w: number) => (state.plan ? Math.round((monday(w).getTime() - parseDay(state.plan.start).getTime()) / 6048e5) : 0)
export type PlanDay = { i: number; date: Date; session: Session | null; original: Session | null; eased: string; done: boolean; act: Act | null }
export function week(w = 0): PlanDay[] {
  const p = state.plan, since = who()?.since ?? "", list = p ? (p.weeks[planWeek(w)]?.sessions ?? []) : starter().filter((x) => key(addDays(monday(w), x.day)) >= since), score = (personal || state.ready?.d === key(TODAY) ? readiness().score : null) ?? 100, from = daysAgo(monday(w))
  const did = state.acts.map((a) => ({ id: a.id, day: from - daysAgo(a.date), sport: a.sport, min: a.min })).filter((a) => a.day >= 0 && a.day < 7)
  const hits = matchWeek(list.filter((s) => state.done[key(addDays(monday(w), s.day))] == null), did, from)
  return Array.from({ length: 7 }, (_, i) => {
    const original = list.find((s) => s.day === i) ?? null, date = addDays(monday(w), i)
    let session = original, eased = ""
    const mark = state.done[key(date)], act = original && hits[i] != null ? state.acts.find((a) => a.id === hits[i])! : null, done = !!original && (mark == null ? !!act : !!mark)
    if (!w && i === DOW && original && !done) {
      if (score < 50) { eased = original.title; session = { ...original, title: "Rest today", minutes: 0, level: "easy", steps: ["Stretch or stroll if you feel like it"] } }
      else if (score < 75 && original.level === "hard") { eased = original.title; session = { ...original, title: "Easy 30 minutes", minutes: 30, level: "easy", steps: talk } }
    }
    return { i, date, session, original, eased, done, act }
  })
}
/** Sessions that somebody marked as done and no tracker recorded. A recorded workout that fits is the same training, so it counts only once. */
export function byHand(w = 0): PlanDay[] {
  const all = week(w), mine = all.filter((d) => d.original && d.done && !d.act && d.date <= TODAY); if (!mine.length) return mine
  const from = daysAgo(monday(w)), used = new Set(all.map((d) => d.act?.id)), did = state.acts.filter((a) => !used.has(a.id)).map((a) => ({ id: a.id, day: from - daysAgo(a.date), sport: a.sport, min: a.min })).filter((a) => a.day >= 0 && a.day < 7)
  const hits = matchWeek(mine.map((d) => d.original!), did, from)
  return mine.filter((d) => hits[d.i] == null)
}
