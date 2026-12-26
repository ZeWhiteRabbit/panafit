import * as React from "react"
import { Scale } from "lucide-react"
import { Card, H2, KV, Meter, Page, Quiet } from "@/components/kit"
import { Tip } from "@/components/ui/tip"
import { Trend, type Point } from "@/components/ui/chart"
import { Button } from "@/components/ui/button"
import { Field, Input } from "@/components/ui/field"
import { Sheet } from "@/components/ui/drawer"
import { Choice } from "@/components/ui/toggle-group"
import { useMe, who } from "@/lib/account"
import { HIGH, LOW, bmi, healthy, last, pace, words } from "@/lib/body"
import { get, save, setWeight, useStore, type Weigh } from "@/lib/store"
import { TODAY, addDays, clamp, dayMonth, daysAgo, key, parseDay, shortDate } from "@/lib/utils"

const k1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1)
export function goalLine(): { text: string; part: number } | null {
  const { weights: w, weightGoal: g } = get(); if (!g || !w.length) return null
  const now = last(w).kg, all = Math.abs(g.from - g.kg), left = now - g.kg
  if (all < 1) return Math.abs(left) <= 1 ? { text: `Steady around ${k1(g.kg)} kg`, part: 1 } : { text: `${k1(Math.abs(left))} kg ${left > 0 ? "above" : "below"} your goal`, part: clamp(1 - (Math.abs(left) - 1) / 4, 0, 1) }
  const done = g.from > g.kg ? left <= 0 : left >= 0
  return { text: done ? "You reached your goal" : `${k1(Math.abs(left))} kg to your goal`, part: done ? 1 : clamp((g.from - now) / (g.from - g.kg), 0, 1) }
}

/** The card on Goals. */
export function WeightCard() {
  const { weights: w, height } = useStore(), g = goalLine()
  if (!w.length) return <a href="#weight" className="grid gap-1 rounded-3xl bg-card px-5 py-4.5"><H2>Weight</H2><span className="text-[15px] text-muted-foreground">Track your weight and BMI, and set a goal if you like.</span><span className="pt-1 text-[15px] font-semibold text-link">Start</span></a>
  return <a href="#weight" className="grid gap-2.5 rounded-3xl bg-card px-5 py-4.5"><span className="flex items-baseline justify-between gap-2"><H2>Weight</H2><span className="text-right text-sm text-muted-foreground">{height ? `BMI ${k1(bmi(last(w).kg, height))}` : dayMonth(parseDay(last(w).date))}</span></span><span className="text-[28px] leading-none font-semibold">{k1(last(w).kg)}<span className="ml-1 text-[15px] font-medium">kg</span></span>{g && <><Meter value={g.part} className="bg-(--weight)/15" bar="bg-(--weight)" /><span className="text-sm text-muted-foreground">{g.text}</span></>}</a>
}

function Entry({ was, close }: { was: Weigh | null; close: () => void }) {
  const { weights: w } = useStore(), [v, setV] = React.useState(was ? String(was.kg) : w.length ? k1(last(w).kg) : ""), [d, setD] = React.useState(was?.date ?? key(TODAY)), [err, setErr] = React.useState("")
  const kg = Math.round(parseFloat(v.replace(",", ".")) * 10) / 10
  return (
    <form className="grid gap-4" noValidate onSubmit={(e) => { e.preventDefault(); if (!(kg >= 30 && kg <= 350)) return setErr("Enter a weight between 30 and 350 kg."); if (!d || d > key(TODAY)) return setErr("That day is still to come. Choose today or an earlier one."); if (was && was.date !== d) setWeight(was.date, null); setWeight(d, kg); close() }}>
      <div className="grid grid-cols-2 gap-3.5"><Field label="Weight, in kg"><Input id="w-kg" inputMode="decimal" autoComplete="off" value={v} onFocus={(e) => e.target.select()} onChange={(e) => { setV(e.target.value); setErr("") }} /></Field><Field label="Day"><Input id="w-day" type="date" max={key(TODAY)} value={d} onChange={(e) => setD(e.target.value)} /></Field></div>
      {err && <p role="alert" className="rounded-2xl bg-alert px-4 py-3 text-[15px]">{err}</p>}<Button type="submit">Save</Button>{was && <Button variant="ghost" onClick={() => { setWeight(was.date, null); close() }}>Remove this entry</Button>}
    </form>
  )
}
export function HeightField({ then }: { then?: () => void }) {
  const { height } = useStore(), [v, setV] = React.useState(height ? String(height) : ""), n = Math.round(parseFloat(v.replace(",", "."))), ok = n >= 120 && n <= 230
  return <div className="flex items-end gap-2.5"><Field label="Height, in cm" className="grow"><Input id="height" inputMode="numeric" autoComplete="off" value={v} onChange={(e) => setV(e.target.value)} onBlur={() => !then && (ok ? n !== height && save("height", n) : setV(height ? String(height) : ""))} /></Field>{then && <Button disabled={!ok} onClick={() => { save("height", n); then() }}>Save</Button>}</div>
}
function GoalForm({ close }: { close: () => void }) {
  const s = useStore(), g = s.weightGoal, now = last(s.weights).kg, [v, setV] = React.useState(g ? k1(g.kg) : ""), [err, setErr] = React.useState(""), [lo, hi] = healthy(s.height)
  const kg = Math.round(parseFloat(v.replace(",", ".")) * 10) / 10
  return (
    <form className="grid gap-4" onSubmit={(e) => {
      e.preventDefault(); if (!(kg >= 30 && kg <= 350)) return setErr("Enter a weight between 30 and 350 kg.")
      if (kg < lo) return setErr(`That is below the healthy range for your height, which starts at ${k1(lo)} kg. Choose ${k1(lo)} kg or more, or talk to a doctor about what is right for you.`)
      save("weightGoal", { kg, from: now, d: key(TODAY) }); close()
    }}>
      <Field label="Goal weight, in kg"><Input id="g-kg" inputMode="decimal" autoComplete="off" value={v} onChange={(e) => { setV(e.target.value); setErr("") }} /></Field>
      <Quiet>You are at {k1(now)} kg. The healthy range for {s.height} cm is {k1(lo)} to {k1(hi)} kg. To stay where you are, enter your current weight.</Quiet>
      {err && <p role="alert" className="rounded-2xl bg-alert px-4 py-3 text-[15px]">{err}</p>}
      <Button type="submit">Save goal</Button>{g && <Button variant="ghost" onClick={() => { save("weightGoal", null); close() }}>Remove goal</Button>}
    </form>
  )
}

/** Who can see this, in one line, true for this person's own settings. */
function Who() {
  const m = useMe()
  return <Quiet className="px-1.5">Other members never see this. {m?.ai && m.aiWeight ? "The AI coach uses it without your name." : "It is not sent to the AI coach."}{m?.ai && <> <a href="#set-coach" className="font-semibold text-link">Change</a></>} Not medical advice.</Quiet>
}
export function Weight() {
  const s = useStore(), w = s.weights, [span, setSpan] = React.useState("90"), [open, setOpen] = React.useState<"" | "add" | "goal">(""), [edit, setEdit] = React.useState<Weigh | null>(null), [all, setAll] = React.useState(false), n = +span
  const close = () => { setOpen(""); setEdit(null) }, add = <Button onClick={() => setOpen("add")}>{w.length ? "Log today's weight" : "Add your first weight"}</Button>
  const sheets = <><Sheet open={open === "add" || !!edit} onClose={close} title={edit ? "Edit this entry" : "Log your weight"}>{(open === "add" || edit) && <Entry key={edit?.date ?? "new"} was={edit} close={close} />}</Sheet><Sheet open={open === "goal"} onClose={close} title="Goal weight">{open === "goal" && <GoalForm close={close} />}</Sheet></>
  if (!w.length) return <Page title="Weight" back={["goals", "Goals"]} head={{ tone: "body", name: "Weight", tip: "weight", value: "No entry yet", icon: Scale }}><Card><p>Weigh yourself when it suits you. Once a week is enough to see a trend.</p>{add}</Card><Who />{sheets}</Page>
  const x = last(w), h = s.height, b = h ? bmi(x.kg, h) : 0, [lo, hi] = h ? healthy(h) : [0, 0], young = (who()?.age ?? 30) < 20, g = goalLine(), p = pace(w), goal = s.weightGoal
  const before = [...w].reverse().find((q) => daysAgo(parseDay(q.date)) - daysAgo(parseDay(x.date)) >= 25), diff = before ? x.kg - before.kg : null
  const per = n > 120 ? 7 : 1, pts: Point[] = Array.from({ length: Math.ceil(n / per) }, (_, i) => { const to = addDays(TODAY, -(Math.ceil(n / per) - 1 - i) * per), from = key(addDays(to, 1 - per)), v = w.filter((q) => q.date >= from && q.date <= key(to)); return { label: dayMonth(to), tip: shortDate(to), a: v.length ? +k1(v.reduce((q, r) => q + r.kg, 0) / v.length) : null } })
  const X = (v: number) => clamp(((v - 15) / 20) * 100, 3, 97), fast = p != null && p < -0.9
  return (
    <Page title="Weight" back={["goals", "Goals"]} head={{ tone: "body", name: "Weight", tip: "weight", value: `${k1(x.kg)} kg`, line: g ? g.text : daysAgo(parseDay(x.date)) ? `On ${dayMonth(parseDay(x.date))}` : "Today", part: g ? g.part : null, icon: Scale }}>
      <Card>
        <Quiet>{daysAgo(parseDay(x.date)) ? shortDate(parseDay(x.date)) : "Today"}{diff != null && (Math.abs(diff) < 0.3 ? ", about the same as four weeks before" : `, ${k1(Math.abs(diff))} kg ${diff > 0 ? "more" : "less"} than four weeks before`)}</Quiet>
        {add}
      </Card>
      <Card><Choice label="Period" value={span} onChange={setSpan} options={[["28", "4 weeks"], ["90", "3 months"], ["365", "1 year"]]} />
        {pts.filter((q) => q.a != null).length > 1 ? <Trend data={pts} label={`Weight, ${n === 365 ? "last 12 months" : `last ${n} days`}`} color="var(--weight)" fmt={(v) => `${k1(v)} kg`} goal={goal?.kg} every={Math.ceil(pts.length / 4) - 1} close /> : <p>Add a second weight in this period to see your trend.</p>}
        <Quiet>{goal ? "The dashed line is your goal. " : ""}Day-to-day changes are mostly water. The trend is what counts.</Quiet></Card>
      {fast && <p className="rounded-2xl bg-alert px-4 py-3 text-[15px]">You are losing about {k1(-p!)} kg a week, which is fast. Slower is usually safer. If you did not plan this, or feel unwell, talk to a doctor.</p>}
      <Card>{!h ? <><H2>Your BMI</H2><p className="text-[15px]">Add your height once to see it.</p><HeightField then={() => {}} /></> : <>
        <div className="flex items-baseline justify-between gap-3"><H2 className="flex items-center gap-1.5">BMI<Tip id="bmi" /></H2><span className="text-[34px] leading-none font-semibold">{k1(b)}</span></div>
        {young ? <Quiet>The usual adult ranges start at age 20, so no range is shown.</Quiet> : <><p className="-mt-1.5">{words(b)}</p>
          <div role="img" aria-label={`BMI ${k1(b)}. The healthy range is 18.5 to under 25.`} className="grid gap-1.5"><div className="relative h-4 rounded-full bg-background"><div className="absolute inset-y-0 rounded-full bg-(--weight)/35" style={{ left: `${X(LOW)}%`, width: `${X(HIGH) - X(LOW)}%` }} /><div className="absolute top-1/2 size-5.5 -translate-1/2 rounded-full border-4 border-(--dot) bg-(--weight)" style={{ left: `${X(b)}%` }} /></div><div className="relative h-5 text-[13px] text-muted-foreground"><span className="absolute -translate-x-1/2" style={{ left: `${X(LOW)}%` }}>18.5</span><span className="absolute -translate-x-1/2" style={{ left: `${X(HIGH)}%` }}>25</span></div></div>
          <Quiet>For {h} cm, healthy is {k1(lo)} to {k1(hi)} kg. BMI is a rough guide: it cannot tell muscle from fat and does not fit pregnancy.{b < LOW || b >= 30 ? " A doctor can tell you what it means for you." : ""}</Quiet></>}</>}</Card>
      {h > 0 && <Card>{!goal || !g ? <><H2>Goal weight</H2><p className="text-[15px] text-muted-foreground">Optional. You can lose, gain or stay where you are.</p><Button variant="secondary" onClick={() => setOpen("goal")}>Set a goal</Button></> : <>
        <div className="flex items-baseline justify-between gap-3"><H2>Goal: {k1(goal.kg)} kg</H2><Button variant="ghost" size="sm" className="-my-2 -mr-3" onClick={() => setOpen("goal")}>Change</Button></div><Meter value={g.part} className="bg-(--weight)/15" bar="bg-(--weight)" /><p>{g.text}</p>
        <div className="grid grid-cols-2 gap-3"><KV v={`${k1(goal.from)} kg`} k={`Start, ${dayMonth(parseDay(goal.d))}`} /><KV v={p == null ? "–" : Math.abs(p) < 0.1 ? "Steady" : `${p > 0 ? "+" : "−"}${k1(Math.abs(p))} kg`} k={p == null ? "A week, needs 4 entries" : "A week, lately"} /></div></>}</Card>}
      <Card className="gap-1"><H2>Entries</H2><ul>{[...w].reverse().slice(0, all ? 400 : 5).map((q) => <li key={q.date}><button type="button" className="flex min-h-12 w-full items-center justify-between gap-3 text-left" onClick={() => setEdit(q)}><span>{shortDate(parseDay(q.date))}</span><span className="font-semibold">{k1(q.kg)} kg</span></button></li>)}</ul>{w.length > 5 && !all && <Button variant="ghost" size="sm" className="-ml-4 w-fit" onClick={() => setAll(true)}>Show all</Button>}</Card>
      <Who />
      {sheets}
    </Page>
  )
}
