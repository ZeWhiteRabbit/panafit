import * as React from "react"
import { Brain, ChevronDown, ChevronRight, ChevronUp, Flame, Footprints, Gauge, HeartPulse, Lightbulb, Moon, Scale, ShieldPlus, SlidersHorizontal, Zap, type LucideIcon } from "lucide-react"
import { Page, Card, H2, Quiet, KV } from "@/components/kit"
import { Bars, Trend, type Point } from "@/components/ui/chart"
import { Choice } from "@/components/ui/toggle-group"
import { Button } from "@/components/ui/button"
import { Tip } from "@/components/ui/tip"
import { Sheet } from "@/components/ui/drawer"
import { HIDDEN, day, get, readiness, save, saveAll, total, useStore, type Day, type Kind } from "@/lib/store"
import { canConnect, personal, who } from "@/lib/account"
import { HIGH, LOW, bmi, last, words } from "@/lib/body"
import { goalLine } from "./weight"
import { fresh } from "./coach"
import { LEARN, learned, quiet } from "@/lib/quiet"
import { Arrange, type Item } from "@/components/arrange"
import { GoalForm } from "./goals"
import { DRINKS, drinkHead, DrinkFact, DrinkToday, DrinksCard, litres, waterGoal } from "./drinks"
import { SleepExtra } from "./sleep"
import { HealthCard } from "./health"
import { ReadyCard } from "./ready"
import type { Head, Tone } from "@/components/head"
import { TODAY, addDays, avg, clamp, cn, dayMonth, daysAgo, hm, key, longDate, parseDay, monthName, nn, num, shortDate } from "@/lib/utils"

type Stat = { name: string; unit: string; color: string; text: string; get: (d: Day) => number | undefined; soFar?: boolean; line?: boolean; show?: (v: number) => string; note: string }
export const STATS: Record<string, Stat> = {
  steps: { name: "Steps", unit: "", color: "var(--steps)", text: "text-[#2e1c00]", get: (d) => d.steps, soFar: true, note: "Steps counted by your tracker." },
  calories: { name: "Calories", unit: "kcal", color: "var(--calories)", text: "text-[#2e1c00]", get: total, soFar: true, note: "Everything you burned: resting plus active." },
  sleep: { name: "Sleep", unit: "", color: "var(--sleep)", text: "text-white", get: (d) => d.sleep, show: hm, note: "Time asleep, without the minutes you were awake." },
  water: { name: "Water", unit: "", color: "var(--water)", text: "text-white", get: (d) => (d.water == null ? undefined : d.water / 1000), soFar: true, show: (v) => litres(Math.round(v * 1000)), note: "" },
  caffeine: { name: "Caffeine", unit: "mg", color: "var(--caffeine)", text: "text-white", get: (d) => d.caf, soFar: true, note: "" },
  alcohol: { name: "Alcohol", unit: "drinks", color: "var(--alcohol)", text: "text-white", get: (d) => (d.alc == null ? undefined : d.alc / 10), soFar: true, show: (v) => String(+v.toFixed(1)), note: "" },
  nicotine: { name: "Nicotine", unit: "times", color: "var(--nicotine)", text: "text-white", get: (d) => d.nic, soFar: true, show: (v) => String(+v.toFixed(1)), note: "" },
  battery: { name: "Body energy", unit: "", color: "var(--battery)", text: "text-white", get: (d) => d.bmax ?? d.battery, note: "The highest level of each day, usually after sleep." },
  hrv: { name: "HRV", unit: "ms", color: "var(--hrv)", text: "text-white", get: (d) => d.hrv, line: true, note: "Your average overnight. Higher than your own usual is generally a good sign." },
  stress: { name: "Stress", unit: "", color: "var(--stress)", text: "text-white", get: (d) => d.stress, line: true, note: "Your daily average, from 0 to 100. Lower is calmer." },
}
export let shift = 0                                                        // days between today and the last day with data, when a history was added by hand
const back = (f: (d: Day) => number | undefined) => nn(Array.from({ length: 28 }, (_, i) => f(day(i + 1 + shift))))
/** The person's own normal band: their 28-day average, give or take the usual spread. */
export function band(k: "hrv" | "stress"): [number, number] | null {
  const v = back((d) => d[k]); if (v.length < 7) return null
  const m = avg(v), sd = Math.max(1, Math.sqrt(avg(v.map((x) => (x - m) ** 2))))
  return [Math.round(m - sd), Math.round(m + sd)]
}

/** One number, one plain sentence, one simple drawing. Everything else is one tap away. */
const LOOK: Record<string, { name: string; color: string; text: string }> = { ...STATS, weight: { name: "Weight", color: "var(--weight)", text: "text-white" } }
function Tile({ id, icon: I, value, unit, say, children, ask, wide }: Partial<Fact> & { id: string; icon: LucideIcon; children?: React.ReactNode; ask?: string; wide?: boolean }) {
  const s = LOOK[id], none = value == null
  return (
    <div className={cn("relative grid", wide && "col-span-2")}><a href={id === "weight" ? "#weight" : "#stat-" + id} className={cn("flex flex-col", none && !get().hasData ? "min-h-[104px]" : "min-h-[166px]", " rounded-[28px] p-4")} style={{ background: `var(--${id}-soft)` }}>
      <h3 className="flex items-center gap-1 text-[15px] leading-tight"><span className={cn("mr-1 grid size-7 shrink-0 place-items-center rounded-full ", s.text)} style={{ background: s.color }}><I aria-hidden size={16} strokeWidth={2.2} /></span><span className="min-w-0 grow pr-3.5">{s.name}</span></h3>
      {!none && <div className="mt-3 flex items-baseline gap-1 text-[34px] leading-none font-semibold whitespace-nowrap max-[359px]:text-[28px]">{typeof value === "number" ? num(value) : value}{unit && <span className="text-[15px] font-medium">{unit}</span>}</div>}
      <p className={cn("text-[15px] leading-snug", none ? "mt-auto" : "mt-1.5", none && (ask ? "font-semibold text-link" : "text-muted-foreground"))}>{none ? ask ?? "No data yet" : say}</p>
      {!none && <div className="mt-auto pt-3">{children}</div>}
    </a><Tip id={id} className="absolute top-2 -right-1 m-0 [&_svg]:size-4" /></div>
  )
}
/** Your usual band, and a dot for where you are now. */
function Usual({ v, from, to, range, color }: { v: number; from: number; to: number; range: [number, number] | null; color: string }) {
  const X = (x: number) => clamp(((x - from) / (to - from)) * 100, 0, 100)
  return <div aria-hidden className="relative h-4 rounded-full bg-(--track)">{range && <div className="absolute inset-y-0 rounded-full opacity-40" style={{ left: `${X(range[0])}%`, width: `${Math.max(12, X(range[1]) - X(range[0]))}%`, background: color }} />}<div className="absolute top-1/2 size-5.5 -translate-1/2 rounded-full border-4 border-(--dot)" style={{ left: `${clamp(X(v), 7, 93)}%`, background: color }} /></div>
}

const Bar = ({ part, color }: { part: number; color: string }) => <div aria-hidden className="h-4 overflow-hidden rounded-full bg-(--track)"><div className="h-full rounded-full" style={{ width: `${clamp(part, 0.06, 1) * 100}%`, background: color }} /></div>
/** Every card on Today. The order and what is shown are the person's own choice. */
export const CARDS: Record<string, Item> = Object.fromEntries(([["ready", "Training readiness", Gauge, "var(--primary)"], ["health", "Health Score", ShieldPlus, "var(--primary)"], ["insights", "Insights", Lightbulb, "var(--primary)"], ["water", "Water", DRINKS.water.icon, "var(--water)"], ["caffeine", "Caffeine", DRINKS.caffeine.icon, "var(--caffeine)"], ["alcohol", "Alcohol", DRINKS.alcohol.icon, "var(--alcohol)"], ["nicotine", "Nicotine", DRINKS.nicotine.icon, "var(--nicotine)"], ["steps", "Steps", Footprints, "var(--steps)", true], ["calories", "Calories", Flame, "var(--calories)", true], ["sleep", "Sleep", Moon, "var(--sleep)"], ["battery", "Body energy", Zap, "var(--battery)"], ["hrv", "HRV", HeartPulse, "var(--hrv)"], ["stress", "Stress", Brain, "var(--stress)"], ["weight", "Weight", Scale, "var(--weight)"]] as [string, string, LucideIcon, string, boolean?][]).map(([id, name, icon, color, dark]) => [id, { id, name, icon, color, dark }]))
/** The parts of Today. A card always stays in its part; the parts, and the cards inside them, can be put in any order. */
export const PARTS: Record<string, { name: string; ids: string[] }> = { overview: { name: "At a glance", ids: ["ready", "health", "insights"] }, add: { name: "What you had today", ids: ["water", "caffeine", "alcohol", "nicotine"] }, activity: { name: "How you moved", ids: ["steps", "calories"] }, recovery: { name: "How you rested", ids: ["sleep", "battery", "hrv", "stress"] }, body: { name: "Your body", ids: ["weight"] } }
export function parts(ids: string[]) {
  const out: { id: string; name: string; ids: string[] }[] = []
  for (const k of ids) { const id = Object.keys(PARTS).find((x) => PARTS[x].ids.includes(k))!, was = out.find((x) => x.id === id); if (was) was.ids.push(k); else out.push({ id, name: PARTS[id].name, ids: [k] }) }
  return out
}
export const cardOrder = () => { const all = Object.keys(CARDS).filter((k) => !personal || !["water", "caffeine", "alcohol", "nicotine", "weight"].includes(k)), out = get().todayOrder.filter((k) => all.includes(k))
  if (!out.length) return all
  all.forEach((k, i) => { if (!out.includes(k)) out.splice(i ? out.indexOf(all[i - 1]) + 1 : Math.max(0, out.findIndex((x) => PARTS.overview.ids.includes(x))), 0, k) })      // a card added later goes to its usual neighbour
  return parts(out).flatMap((x) => x.ids)                                  // an order saved before there were parts is put right here
}
export const cardsShown = () => cardOrder().filter((k) => !get().todayHide.includes(k))
/** Small cards sit two in a row, and one left over takes the whole width. Drinks next to each other share a row. */
function rows(ids: string[]) {
  const out: { ids: string[]; wide?: boolean }[] = [], drink = (k: string) => k in DRINKS, full = (k: string) => k === "insights" || drink(k)
  for (let i = 0; i < ids.length; ) {
    let j = i + 1
    if (drink(ids[i])) { while (j < ids.length && drink(ids[j])) j++; out.push({ ids: ids.slice(i, j) }) }
    else if (full(ids[i])) out.push({ ids: [ids[i]] })
    else { while (j < ids.length && !full(ids[j])) j++; const run = ids.slice(i, j); run.forEach((k, n) => out.push({ ids: [k], wide: run.length % 2 === 1 && n === run.length - 1 })) }
    i = j
  }
  return out
}
type Fact = { value?: number | string; unit?: string; say: string; part?: number }
/** What each card says. The header of the page behind it says the same. */
function facts(d: Day) {
  const s = get(), goal = s.goals.steps, cal = total(d), all = back(total), norm = all.length >= 7 ? Math.round(avg(all) / 50) * 50 : 0, bb = d.battery, hb = band("hrv"), h = d.hrv, st = d.stress, far = shift ? "" : " so far", z = (day(0).sleep != null ? day(0) : d).sleep
  const f = {
    steps: { value: d.steps, say: !goal ? (shift ? "steps" : "steps so far") : shift ? `${Math.round(((d.steps ?? 0) / goal) * 100)}% of your goal` : (d.steps ?? 0) >= goal ? "Goal reached. Well done!" : `${num(goal - (d.steps ?? 0))} to your goal`, part: goal ? (d.steps ?? 0) / goal : undefined },
    sleep: { value: z == null ? undefined : hm(z), say: (z ?? 0) < 6 ? "A short night" : (z ?? 0) < 7 ? "A little short" : (z ?? 0) <= 9.5 ? "A good night" : "A long night", part: (z ?? 0) / (s.goals.sleep || 8) },
    battery: { value: bb, say: shift ? "At the end of the day" : (bb ?? 0) >= 75 ? "Full of energy" : (bb ?? 0) >= 50 ? "Plenty left" : (bb ?? 0) >= 25 ? "Take it a bit slower" : "Time to recharge", part: (bb ?? 0) / 100 },
    hrv: { value: h, unit: "ms", say: !hb ? "Still learning your usual" : (h ?? 0) < hb[0] ? "Lower than your usual" : (h ?? 0) > hb[1] ? "Higher than your usual" : "In your usual range" },
    stress: { value: st, say: ((st ?? 0) <= 25 ? "Very calm" : (st ?? 0) <= 50 ? "Calm" : (st ?? 0) <= 75 ? "Somewhat tense" : "Tense") + far },
    calories: { value: cal, unit: "kcal", say: !norm ? `burned${far}` : (cal ?? 0) > norm ? "More than a usual day" : `of about ${num(norm)} a day`, part: norm ? (cal ?? 0) / norm : undefined },
  }
  return f as Record<keyof typeof f, Fact>
}
const TONES: Record<string, Tone> = { steps: "move", calories: "move", sleep: "rest", battery: "rest", hrv: "rest", stress: "rest" }
function statHead(id: string): Head {
  if (!personal && id in DRINKS) return { ...drinkHead(id as Kind), own: true }
  const d = day(shift), f = facts(d)[id as "steps"], none = f.value == null, own = id === "sleep" && day(0).sleep != null, low = f.say[0].toLowerCase() + f.say.slice(1)
  return { tone: TONES[id] ?? "app", name: STATS[id].name, tip: id, icon: CARDS[id].icon, value: none ? "No data yet" : typeof f.value === "number" ? num(f.value) + (f.unit ? " " + f.unit : "") : f.value, part: none ? null : f.part,
    line: none ? undefined : shift && !own ? `${dayMonth(d.date)}: ${low}` : id === "sleep" || id === "hrv" ? `Last night, ${low}` : f.say[0].toUpperCase() + f.say.slice(1) }
}
function Cards({ d }: { d: Day }) {
  const x = facts(d), hb = band("hrv"), sb = band("stress"), s = get(), w = last(s.weights), g = goalLine(), b = w && s.height ? bmi(w.kg, s.height) : 0, adult = (who()?.age ?? 30) >= 20
  const bar = (id: "steps" | "sleep" | "battery" | "calories") => (x[id].part == null ? null : <Bar part={x[id].part!} color={`var(--${id})`} />)
  const draw: Record<string, (wide?: boolean) => React.ReactNode> = {
    insights: () => <InsightCard />, ready: (wide) => <ReadyCard wide={wide} />, health: (wide) => <HealthCard wide={wide} ago={Math.max(0, shift - 1)} />,
    steps: (wide) => <Tile wide={wide} id="steps" icon={Footprints} {...x.steps}>{bar("steps")}</Tile>,
    sleep: (wide) => <Tile wide={wide} id="sleep" icon={Moon} {...x.sleep} ask={personal ? undefined : "Add last night"}>{bar("sleep")}</Tile>,
    battery: (wide) => <Tile wide={wide} id="battery" icon={Zap} {...x.battery}>{bar("battery")}</Tile>,
    hrv: (wide) => <Tile wide={wide} id="hrv" icon={HeartPulse} {...x.hrv}>{hb && <Usual v={d.hrv ?? 0} from={hb[0] - (hb[1] - hb[0])} to={hb[1] + (hb[1] - hb[0])} range={hb} color="var(--hrv)" />}</Tile>,
    stress: (wide) => <Tile wide={wide} id="stress" icon={Brain} {...x.stress}><Usual v={d.stress ?? 0} from={0} to={100} range={sb} color="var(--stress)" /></Tile>,
    calories: (wide) => <Tile id="calories" wide={wide} icon={Flame} {...x.calories}>{bar("calories")}</Tile>,
    weight: (wide) => <Tile wide={wide} id="weight" icon={Scale} value={w ? w.kg.toFixed(1) : undefined} unit="kg" ask="Add your weight" say={!w ? "" : g ? g.text : b && adult ? words(b) : daysAgo(parseDay(w.date)) ? `on ${dayMonth(parseDay(w.date))}` : "today"}>
        {g ? <Bar part={g.part} color="var(--weight)" /> : b && adult ? <Usual v={b} from={15} to={35} range={[LOW, HIGH]} color="var(--weight)" /> : null}</Tile>,
  }
  const list = cardsShown()
  if (!list.length) return <Card><p>All cards are switched off.</p></Card>
  return <div id="cards" className="grid gap-7">{parts(list).map((x) => { const plain = x.id !== "add"; return (           // only the drinks need a title, the other cards name themselves
    <section key={x.id} aria-label={plain ? x.name : undefined} aria-labelledby={plain ? undefined : "part-" + x.id} className="grid min-w-0 gap-3">
      {!plain && <h2 id={"part-" + x.id} className="px-1.5 text-xl leading-tight">{x.name}</h2>}
      <div className="grid min-w-0 grid-cols-2 gap-3.5">{rows(x.ids).map((r) => <React.Fragment key={r.ids.join()}>{r.ids[0] in DRINKS ? <DrinksCard kinds={r.ids as Kind[]} /> : draw[r.ids[0]](r.wide)}</React.Fragment>)}</div>
    </section>) })}</div>
}
/** Order and visibility, reached from Today itself and from the settings. */
export function TodayEdit({ back }: { back: [string, string] }) {
  const s = useStore(), list = parts(cardOrder()), order = (l: { ids: string[] }[]) => save("todayOrder", l.flatMap((x) => x.ids)), [said, setSaid] = React.useState("")
  const step = (i: number, by: number) => { const l = [...list], [x] = l.splice(i, 1); l.splice(i + by, 0, x); order(l); setSaid(`${x.name} is now part ${i + by + 1} of ${l.length}`) }
  const arrow = "grid min-h-11 w-11 place-items-center rounded-xl text-link disabled:opacity-25"
  return (
    <Page title="Your Today screen" sub="Move whole parts or single cards. Switch off what you do not need." back={back}>
      {list.map((x, i) => <section key={x.id} aria-labelledby={"edit-" + x.id} className="grid gap-1.5">
        <div className="flex items-center pl-1.5"><h2 id={"edit-" + x.id} className="grow text-xl">{x.name}</h2>
          <button type="button" className={arrow} aria-label={`Move ${x.name} part up`} disabled={!i} onClick={() => step(i, -1)}><ChevronUp size={22} /></button><button type="button" className={arrow} aria-label={`Move ${x.name} part down`} disabled={i === list.length - 1} onClick={() => step(i, 1)}><ChevronDown size={22} /></button></div>
        <Arrange items={x.ids.map((k) => CARDS[k])} on={(k) => !s.todayHide.includes(k)} onOrder={(o) => order(list.map((y) => (y === x ? { ids: o } : y)))} onSwitch={(k, on) => save("todayHide", on ? s.todayHide.filter((q) => q !== k) : [...s.todayHide, k])} />
      </section>)}
      <p role="status" className="sr-only">{said}</p>
      <Quiet className="px-1.5">A part disappears from Today when all its cards are off. A card that is off keeps its data. Nicotine is off until you switch it on.</Quiet>
      {(s.todayOrder.length > 0 || [...s.todayHide].sort().join() !== HIDDEN.join()) && <Button variant="ghost" onClick={() => saveAll({ todayOrder: [], todayHide: [...HIDDEN] })}>Back to the standard screen</Button>}
    </Page>
  )
}
/** One piece of advice for the day. It follows readiness, so it never contradicts the plan. */
const advice = () => { const s = readiness().score; return s == null ? undefined : { tip: "readiness", ...(s >= 75 ? { text: "A good day to train", why: "You are well rested." } : s >= 50 ? { text: "Keep it easy today", why: "You are not fully rested." } : { text: "Take a rest day", why: "Your body needs a break." }) } }

/** At most one thing that stands out, and only until the person has seen it. */
function QuietCard() {
  const q = quiet(); if (!q) return null
  return (
    <section aria-label="Stands out" className="grid gap-2 rounded-3xl bg-card py-4 pr-3 pl-5">
      <div className="flex items-start gap-3"><span aria-hidden className="mt-2 size-3 shrink-0 rounded-full" style={{ background: q.color }} /><div className="min-w-0 grow"><h2 className="text-base leading-snug"><a href={"#" + q.href}>{q.title}</a></h2><p className="mt-1 text-[15px]">{q.now}. Your usual is {q.usual}.</p><p className="mt-1 text-[15px] text-muted-foreground">{q.tip}</p></div></div>
      <Button variant="ghost" size="sm" className="justify-self-end" onClick={() => save("quiet", { k: q.k, d: key(TODAY) })}>Got it</Button>
    </section>
  )
}
/** The way in to Insights, always in the same place. */
function InsightCard() {
  const s = useStore(), n = fresh().length, d = learned(), x = fresh()[0] ?? s.insights.find((i) => !i.gone && i.fb !== "no")
  return (
    <a href="#insights" className="col-span-2 flex items-center gap-3.5 rounded-3xl bg-card py-3.5 pr-4 pl-4.5">
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-white"><Lightbulb size={20} strokeWidth={2} /></span>
      <span className="min-w-0 grow"><span className="flex items-center gap-2 text-sm text-muted-foreground"><span className="font-semibold">Insights</span>{n > 0 && <span className="rounded-full bg-primary px-2 text-[13px] leading-5 font-semibold text-white">{n} new</span>}</span><span className="mt-0.5 block text-base leading-snug font-semibold">{x ? x.title : !s.hasData && !personal ? "They start once your tracker is connected" : d < LEARN ? `Getting to know you: day ${d} of ${LEARN}` : "Nothing stands out yet"}</span></span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />
    </a>
  )
}
const some = (n: number) => { const d = day(n); return d.steps != null || d.hrv != null || d.stress != null || d.act != null }
export function Today() {
  const s = useStore(), empty = !personal && !s.hasData
  shift = personal || empty || some(0) ? 0 : Math.max(0, Array.from({ length: 392 }, (_, n) => n).findIndex(some))
  const d = day(shift), name = who()?.name?.split(" ")[0], at = s.synced && !personal ? new Date(s.synced * 1000) : null
  const time = !at ? "" : key(at) === key(TODAY) ? at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : dayMonth(at)
  return (
    <Page title={name ? `Hi ${name}` : "Today"} head={{ tone: "app", say: empty || shift ? undefined : advice() }}>
      {who()?.notice && <p role="status" className="rounded-2xl bg-secondary px-4 py-3 text-[15px] text-secondary-foreground wrap-anywhere">{who()!.notice}</p>}
      {!personal && !empty && !shift && <QuietCard />}
      {who()?.trackerBad ? <a href="#tracker" className="flex items-center gap-3 rounded-2xl bg-alert px-4 py-3 text-[15px]"><span className="grow">No new data arrives, because your tracker has to be connected again.</span><ChevronRight aria-hidden className="size-5 shrink-0" /></a> : who()?.watch && s.synced && Date.now() / 1000 - s.synced > 86400 && <p className="rounded-2xl bg-alert px-4 py-3 text-[15px]">No new data for a day. Open your tracker's phone app and let it sync.</p>}
      {empty ? <a href="#tracker" className="flex items-center gap-3 rounded-3xl bg-secondary px-5 py-4 text-secondary-foreground"><span className="grow">{who()?.watch ? <><span className="block font-semibold">Your data is on its way</span><span className="block text-[15px]">The first numbers take a minute or two.</span></> : canConnect() ? <><span className="block font-semibold">Connect your tracker</span><span className="block text-[15px]">These cards then fill in by themselves.</span></> : <><span className="block font-semibold">Trackers cannot connect yet</span><span className="block text-[15px]">Until then, add your sleep, weight and drinks here yourself.</span></>}</span><ChevronRight aria-hidden className="size-5 shrink-0" /></a>
        : shift > 0 && <p className="rounded-2xl bg-secondary px-4 py-3 text-[15px] text-secondary-foreground">Your data ends on {longDate(d.date)}, so these are the numbers for that day.</p>}
      <Cards d={d} />
      <Button asChild variant="ghost"><a href="#today-edit"><SlidersHorizontal className="size-4.5" />Edit this screen</a></Button>
      {time && <Quiet className="-mt-2 text-center">Updated {time}</Quiet>}
    </Page>
  )
}

export function StatPage({ id }: { id: string }) {
  useStore()
  const s = STATS[id] ?? STATS.steps, [span, setSpan] = React.useState("28"), n = +span, year = n === 365
  const cut = s.soFar ? 1 : 0                                       // today is unfinished, so it stays out of averages
  const range = (a: number, b: number) => nn(Array.from({ length: b - a }, (_, i) => s.get(day(a + i))))
  const now = range(cut, n + cut), before = year ? [] : range(n + cut, 2 * n + cut), mean = avg(now), fmt = s.show ?? ((v: number) => (Math.abs(v) >= 10000 ? `${+(v / 1000).toFixed(1)}k` : num(v))), plain = s.show ?? num, u = s.unit && id !== "alcohol" && id !== "nicotine" ? " " + s.unit : ""
  const [edit, setEdit] = React.useState(false), can = ["steps", "sleep", "water"].includes(id) && (!personal || id !== "water")
  const cal = id === "calories", drink = !personal && id in DRINKS ? (id as keyof typeof DRINKS) : null
  let pts: Point[]
  if (year) {
    const m = new Date(TODAY.getFullYear(), TODAY.getMonth(), 1)
    pts = Array.from({ length: 12 }, (_, i) => {
      const from = new Date(m.getFullYear(), m.getMonth() - 11 + i, 1), days = get().hist.filter((d) => d.date.getMonth() === from.getMonth() && d.date.getFullYear() === from.getFullYear() && !(cut && +d.date === +TODAY))
      const v = nn(days.map(s.get)), some = v.length > 0
      return { label: monthName(from)[0], tip: `${from.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}, daily average`, a: some ? (cal ? avg(nn(days.map((d) => d.rest))) : avg(v)) : null, b: cal && some ? avg(nn(days.map((d) => d.act))) : undefined }
    })
  } else pts = Array.from({ length: n }, (_, i) => { const d = day(n - 1 - i); return { label: n === 7 ? d.date.toLocaleDateString("en-GB", { weekday: "short" }) : dayMonth(d.date), tip: shortDate(d.date), a: cal ? d.rest ?? null : s.get(d) ?? null, b: cal ? d.act ?? null : undefined } })
  const ch = before.length >= n / 2 && now.length ? Math.round((mean / avg(before) - 1) * 100) : null
  const goal = id === "steps" ? get().goals.steps : id === "sleep" ? get().goals.sleep : id === "water" ? waterGoal() / 1000 : undefined
  const chart = { data: pts, label: `${s.name}, ${year ? "last 12 months" : `last ${n} days`}`, color: s.color, fmt, every: n === 28 ? 6 : 0 }
  return (
    <Page title={s.name} back={["today", "Today"]} head={statHead(STATS[id] ? id : "steps")}>
      {drink && <DrinkToday kind={drink} />}
      <Choice label="Period" value={span} onChange={setSpan} options={[["7", "7 days"], ["28", "4 weeks"], ["365", "12 months"]]} />
      <Card>
        {now.length ? <>
          <div><div className="text-[46px] leading-none font-semibold">{plain(mean)}<span className="ml-1.5 text-lg">{s.unit}</span></div><Quiet className="mt-1.5">{id === "sleep" ? "Average night" : drink ? "Average of the days you logged" : "Daily average"}{ch != null && <>, {ch ? `${Math.abs(ch)}% ${ch > 0 ? "higher" : "lower"} than` : "the same as"} the {n === 7 ? "7 days" : "4 weeks"} before</>}</Quiet></div>
          {s.line ? <Trend {...chart} goal={mean} /> : <Bars {...chart} second={cal ? "var(--move-deep)" : undefined} names={cal ? ["Resting", "Active"] : undefined} goal={goal} max={id === "battery" ? 100 : undefined} />}
          <Quiet>{cal ? "The light part is resting, the dark part is active." : s.line ? "The dashed line is your average." : goal ? "The dashed line is your goal." : ""} {cut ? "Today is not in the average." : ""}</Quiet>
        </> : <p>{drink ? "The chart starts tomorrow, because today is not finished yet." : "No data for this period yet."}</p>}
      </Card>
      {now.length > 0 && <Card className="grid-cols-3"><KV v={plain(Math.max(...now))} k={id === "sleep" ? "Longest" : "Highest" + u} /><KV v={plain(Math.min(...now))} k={id === "sleep" ? "Shortest" : "Lowest" + u} /><KV v={now.length} k={id === "sleep" ? "Nights" : "Days with data"} /></Card>}
      {id === "calories" && day(shift).act != null && <Card><H2>{shift ? dayMonth(day(shift).date) : "Today so far"}</H2><div className="grid grid-cols-2 gap-3"><KV v={num(day(shift).act ?? 0)} k="Active" /><KV v={num(day(shift).rest ?? 0)} k="Resting" /></div></Card>}
      {id === "battery" && day(shift).battery != null && <Card><H2>{shift ? dayMonth(day(shift).date) : "Today"}</H2><div className="grid grid-cols-2 gap-3"><KV v={day(shift).battery} k={shift ? "At the end" : "Now"} /><KV v={Math.max(day(shift).bmax ?? 0, day(shift).battery ?? 0)} k="Highest" /></div></Card>}
      {id === "hrv" && band("hrv") && <Card><H2>Your usual is {band("hrv")!.join(" to ")} ms</H2><Quiet>From your last four weeks. A single day outside it is normal.</Quiet></Card>}
      {goal && now.length > 0 && <Card><H2>Goal reached on {now.filter((x) => x >= goal).length} of {now.length} {id === "sleep" ? "nights" : "days"}</H2><Quiet>Your goal is {id === "sleep" ? `${goal} hours a night` : id === "water" ? `${litres(goal * 1000)} a day` : `${num(goal)} steps a day`}. </Quiet><Button variant="secondary" onClick={() => setEdit(true)}>Change goal</Button></Card>}
      {can && !(goal && now.length) && <Button variant="secondary" onClick={() => setEdit(true)}>{id in get().goals ? "Change goal" : "Set a goal"}</Button>}
      {can && <Sheet open={edit} onClose={() => setEdit(false)} title={`${s.name} goal`}>{edit && <GoalForm k={id} close={() => setEdit(false)} />}</Sheet>}
      {id === "sleep" && <SleepExtra d={day(0).sleep != null ? day(0) : day(shift)} nights={now} />}
      {!personal && CARDS[id] && get().todayHide.includes(id) && <Button variant="secondary" onClick={() => save("todayHide", get().todayHide.filter((x) => x !== id))}>Show this card on Today</Button>}
      {drink ? <DrinkFact kind={drink} /> : <Quiet className="px-1.5">{s.note}</Quiet>}
    </Page>
  )
}
export const dayLabel = (d: Date) => (+d === +TODAY ? "Today" : +d === +addDays(TODAY, -1) ? "Yesterday" : shortDate(d))
