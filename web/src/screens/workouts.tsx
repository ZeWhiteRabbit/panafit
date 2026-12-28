import * as React from "react"
import { Activity } from "lucide-react"
import { Card, H2, KV, Meter, Page, Quiet, Row, iconOf } from "@/components/kit"
import { Tip } from "@/components/ui/tip"
import { Bars, HeartRate } from "@/components/ui/chart"
import { Choice } from "@/components/ui/toggle-group"
import { Button } from "@/components/ui/button"
import { SPORTS } from "@/lib/sports"
import { byHand, loadSum, loadRatio, useStore, week, type Act, type PlanDay } from "@/lib/store"
import { DOW, daysAgo, dur, longDate, mmss, num, weekday } from "@/lib/utils"
import { canConnect, personal, who } from "@/lib/account"
import { dayLabel } from "./today"

const pace = (a: Act) => (!a.km ? null : ["Run", "Walk", "Hike", "Snowshoe"].includes(a.sport) ? [mmss((a.min * 60) / a.km), "Pace per km"] : a.sport === "Swim" ? [mmss((a.min * 6) / a.km), "Per 100 m"] : [((a.km / a.min) * 60).toFixed(1), "km/h"])

export function Workouts() {
  const s = useStore(), [f, setF] = React.useState("All"), [n, setN] = React.useState(20)
  const hand = Array.from({ length: 9 }, (_, w) => byHand(-w)).flat(), kinds = ["All", ...[...SPORTS, "Other"].filter((x) => s.acts.some((a) => a.sport === x) || hand.some((d) => d.original!.sport === x))]
  const list: { at: number; act?: Act; day?: PlanDay }[] = [...s.acts.filter((a) => f === "All" || a.sport === f).map((a) => ({ at: a.date.getTime(), act: a })), ...hand.filter((d) => f === "All" || d.original!.sport === f).map((d) => ({ at: d.date.getTime(), day: d }))].sort((a, b) => b.at - a.at)
  const ch = Math.round((loadRatio() - 1) * 100), base = loadSum(7, 35) > 0, mins = s.acts.filter((a) => daysAgo(a.date) < 7).reduce((q, a) => q + a.min, 0), lately = hand.filter((d) => daysAgo(d.date) < 7).length
  const pts = [7, 6, 5, 4, 3, 2, 1, 0].map((w) => ({ label: w ? `${w}w` : "Now", tip: w ? `${w} week${w > 1 ? "s" : ""} ago` : "Last 7 days", a: loadSum(w * 7, w * 7 + 7) }))
  return (
    <Page title="Workouts" head={{ tone: "app", name: "Last 7 days", value: mins ? dur(mins) : lately ? `${lately} session${lately > 1 ? "s" : ""} done` : "No workouts", part: base ? loadRatio() : null, icon: Activity }}>
      <Card><H2 className="flex items-center gap-1.5">Training load by week<Tip id="load" /></H2><p className="-mt-1.5 text-[15px]">{!base ? "Not enough recent workouts to compare yet" : Math.abs(ch) < 8 ? "Your last 7 days match your usual load" : `Your last 7 days are ${Math.abs(ch)}% ${ch > 0 ? "above" : "below"} your usual load`}</p>{pts.some((x) => x.a) && <Bars data={pts} label="Training load for the last eight weeks" color="var(--move)" fmt={num} height={170} />}<Quiet>Minutes times heart-rate intensity. This is the app's own estimate, not your tracker's own training load.</Quiet></Card>
      <Choice label="Sport" value={kinds.includes(f) ? f : "All"} onChange={(v) => { setF(v); setN(20) }} options={kinds.map((k) => [k, k])} />
      {list.slice(0, n).map(({ act: a, day: d }) => d ? <Row key={"d" + d.date.getTime()} sport={d.original!.sport} over={dayLabel(d.date)} title={d.original!.title} sub={`${dur(d.original!.minutes)} planned, marked as done by you`} /> : a && <a key={a.id} href={"#workout-" + a.id} className="rounded-3xl"><Row sport={a.sport} over={dayLabel(new Date(a.date.getFullYear(), a.date.getMonth(), a.date.getDate()))} title={a.title} sub={[dur(a.min), a.km ? `${a.km} km` : "", a.hr ? `${a.hr} bpm` : ""].filter(Boolean).join(", ")} /></a>)}
      {!list.length && <Card><p>No workouts yet.</p>{!personal && (canConnect() ? <Button asChild variant="secondary"><a href="#tracker">Connect your tracker</a></Button> : <Quiet>Mark a session as done in your plan, and it shows up here.</Quiet>)}</Card>}
      {list.length > n && <Button variant="secondary" onClick={() => setN(n + 40)}>Show more</Button>}
    </Page>
  )
}

type Fit = { hr: number[]; zones: number[] }
const cache: Record<number, Fit> = {}
const ZONES: [string, string][] = [["Warm up", "bg-[#ffe0a3]"], ["Easy", "bg-[#ffc94f]"], ["Aerobic", "bg-[#f59f00]"], ["Threshold", "bg-[#d06d00]"], ["Maximum", "bg-[#96400a]"]]       // from light to heavy
function example(a: Act): Fit {
  let seed = a.id * 97 + 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, z = [0, 0, 0, 0, 0]
  const hr = Array.from({ length: 90 }, (_, i) => Math.round(Math.max(80, Math.min(a.max, a.hr - 28 * Math.exp(-i / 5) + i / 16 + 6 * Math.sin(i / 7) + (R() - 0.5) * 5))))
  hr.forEach((v) => { z[v < 114 ? 0 : v < 133 ? 1 : v < 152 ? 2 : v < 171 ? 3 : 4] += (a.min * 60) / 90 })
  return { hr, zones: z }
}
/** Until the watch maker sends whole recordings, the average is placed in a zone estimated from age (208 minus 0.7 times age). */
function Effort({ hr }: { hr: number }) {
  const own = useStore().maxhr, top = own || Math.round(208 - 0.7 * (who()?.age ?? 40)), z = [0.6, 0.7, 0.8, 0.9].filter((x) => hr >= x * top).length
  return <Card><H2>Average effort: {ZONES[z][0].toLowerCase()}</H2><div className="grid grid-cols-5 gap-1.5" aria-hidden>{ZONES.map(([n, c], i) => <div key={n} className={"h-4 rounded-md " + (i === z ? c : "bg-background")} />)}</div><Quiet>Zone {z + 1} of 5, {own ? `from your own maximum heart rate of ${top}.` : `with a maximum heart rate of ${top} estimated from your age. Your real maximum can be 10 or more beats away. You can set it in the settings, under Body.`}</Quiet></Card>
}
export function Workout({ id }: { id: number }) {
  const s = useStore(), a = s.acts.find((x) => x.id === id), [fit, setFit] = React.useState<Fit | "wait" | "fail">("wait")
  React.useEffect(() => {
    if (!a) return
    if (!personal && s.server) return setFit("fail")
    if (!s.server) return setFit(s.ownActs || !a.hr ? "fail" : example(a))
    if (cache[id]) return setFit(cache[id])
    let live = true; setFit("wait")
    fetch("/api/activity/" + id).then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => { cache[id] = d; if (live) setFit(d) }).catch(() => live && setFit("fail"))
    return () => { live = false }
  }, [id])
  if (!a) return <Page title="Workout not found" back={["workouts", "Workouts"]}><Card><p>It may have been deleted at the source.</p></Card></Page>
  const p = pace(a), ago = daysAgo(a.date), plan = ago <= DOW + 21 ? week(ago > DOW ? -Math.ceil((ago - DOW) / 7) : 0).find((d) => d.act?.id === a.id) : null
  const sum = typeof fit === "object" ? fit.zones.reduce((x, y) => x + y, 0) || 1 : 1, top = typeof fit === "object" ? Math.max(...fit.zones, 1) : 1
  return (
    <Page title={a.title} head={{ tone: "move", name: a.title, value: dur(a.min), icon: iconOf(a.sport), line: `${longDate(a.date)}, ${a.date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` }} back={["workouts", "Workouts"]}>
      {(a.km > 0 || a.hr > 0 || a.max > 0 || a.cal > 0) && <Card className="grid-cols-3 gap-y-4.5">{a.km > 0 && <KV v={`${a.km} km`} k="Distance" />}{p && <KV v={p[0]} k={p[1]} />}{a.hr > 0 && <KV v={a.hr} k="Average HR" />}{a.max > 0 && <KV v={a.max} k="Max HR" />}{a.cal > 0 && <KV v={num(a.cal)} k="Calories" />}</Card>}
      {fit === "wait" ? <Card><p>Loading heart rate…</p></Card> : fit === "fail" && !personal && s.server ? (a.hr > 0 ? <Effort hr={a.hr} /> : null) : fit === "fail" ? <Card><p>{s.server ? "The workout file could not be loaded. Try again later." : "The CSV has averages only. The heart-rate curve appears once your watch is connected."}</p></Card> : fit.hr.length < 2 ? <Card><p>No heart-rate recording in this workout.</p></Card> : <>
        <Card><H2>Heart rate</H2><HeartRate label="Heart rate during the workout" data={fit.hr.map((v, i) => ({ t: (i / (fit.hr.length - 1)) * a.min * 60, v }))} /></Card>
        <Card><H2 className="flex items-center gap-1.5">Time in zones<Tip id="zones" /></H2><div className="grid gap-3">{ZONES.map(([n, c], i) => <div key={n} className="grid grid-cols-[84px_1fr_56px] items-center gap-2.5 text-[15px]"><span>{n}</span><Meter value={fit.zones[i] / top} className="bg-background" bar={c} /><span className="text-right">{Math.round(((fit.zones[i] / sum) * sum) / 60)} min</span></div>)}</div></Card></>}
      {plan && <section className="rounded-3xl bg-secondary px-5 py-4.5 text-secondary-foreground"><h2 className="text-base">Counted for your plan</h2><p className="mt-1 text-[15px]">{plan.original!.title} on {weekday(plan.date)}, {plan.original!.minutes} min, {plan.original!.level}.</p></section>}
    </Page>
  )
}
