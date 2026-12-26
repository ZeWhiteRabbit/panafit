import * as React from "react"
import { Activity, ArrowDownUp, Dumbbell, Flame, Footprints, GlassWater, Moon, Pencil, Plus, Route, Scale, Target, type LucideIcon } from "lucide-react"
import { Card, H2, Meter, Page, Quiet } from "@/components/kit"
import { Arrange, Dot, type Item } from "@/components/arrange"
import { Bars } from "@/components/ui/chart"
import { Button } from "@/components/ui/button"
import { Field, Input } from "@/components/ui/field"
import { Tip } from "@/components/ui/tip"
import { Sheet } from "@/components/ui/drawer"
import { personal } from "@/lib/account"
import { goalLine, WeightCard } from "./weight"
import { GOALS, get, goalKeys, intensity, save, saveAll, state4weeks, useStore, weekIntensity } from "@/lib/store"
import { DOW, cn, dayMonth, hm, monday, num } from "@/lib/utils"

const LOOK: Record<string, [LucideIcon, string, boolean?]> = { int: [Activity, "var(--activity)", true], n: [Dumbbell, "var(--move)", true], steps: [Footprints, "var(--steps)", true], acal: [Flame, "var(--calories)", true], sleep: [Moon, "var(--sleep)"], water: [GlassWater, "var(--water)"], weight: [Scale, "var(--weight)"] }
const look = (k: string) => LOOK[k] ?? ([Route, "var(--move)", true] as [LucideIcon, string, boolean?])
export const goalName = (k: string) => (k === "weight" ? "Weight" : GOALS[k].name)
const amount = (k: string, v: number) => (k === "sleep" ? hm(v) : `${Number.isInteger(v) ? num(v) : v}${GOALS[k].unit ? " " + GOALS[k].unit : ""}`)
const target = (k: string) => (k === "weight" ? goalLine()?.text ?? "No goal weight yet" : `${amount(k, get().goals[k])} a ${GOALS[k].per}`)
/** A starting point near what the person already does. */
function suggest(k: string): number {
  const now = state4weeks(k)
  if (k === "int") return 150; if (k === "n") return Math.max(2, Math.round(now ?? 3)); if (k === "sleep") return 8; if (k === "water") return 2000
  if (k === "steps") return Math.max(4000, Math.ceil(((now ?? 7500) * 1.05) / 500) * 500); if (k === "acal") return Math.max(100, Math.ceil(((now ?? 400) * 1.05) / 50) * 50)
  return Math.max(k === "kmSwim" ? 1 : 5, Math.round((now ?? 0) * 1.1))
}
const STEP: Record<string, number> = { int: 10, n: 1, steps: 500, acal: 50, sleep: 0.25, water: 250 }

/** Adds, changes and removes one goal. Also opened from the pages behind the Today cards. */
export function GoalForm({ k, close, removed }: { k: string; close: () => void; removed?: (k: string) => void }) {
  const { goals } = useStore(), has = k in goals, [v, setV] = React.useState(String(has ? goals[k] : suggest(k))), [err, setErr] = React.useState(""), d = GOALS[k], by = STEP[k] ?? 1, x = parseFloat(v.replace(",", ".")), now = state4weeks(k), max = k === "sleep" ? 14 : k === "steps" ? 100000 : 20000
  const bump = (n: number) => { setErr(""); setV(String(Math.max(by, +((Number.isFinite(x) ? x : 0) + n).toFixed(2)))) }, round = "size-13 shrink-0 text-2xl"
  return (
    <form className="grid gap-4" noValidate onSubmit={(e) => { e.preventDefault(); if (!(x > 0 && x <= max)) return setErr(`Enter a number between ${by} and ${num(max)}.`); save("goals", { ...goals, [k]: x }); close() }}>
      <Field label={`Goal for each ${d.per}${d.unit ? `, in ${{ h: "hours", ml: "millilitres", min: "minutes" }[d.unit] ?? d.unit}` : ""}`}><span className="flex items-center gap-3"><Button variant="secondary" size="icon" className={round} aria-label="Less" onClick={() => bump(-by)}>−</Button><Input id="goal-target" inputMode="decimal" autoComplete="off" className="min-h-14 text-center text-2xl font-semibold" value={v} onFocus={(e) => e.target.select()} onChange={(e) => { setV(e.target.value); setErr("") }} /><Button variant="secondary" size="icon" className={round} aria-label="More" onClick={() => bump(by)}>+</Button></span></Field>
      {now != null && now > 0 && <Quiet>Lately you average {amount(k, k === "sleep" ? now : now >= 100 ? Math.round(now / 10) * 10 : +now.toFixed(1))} a {d.per}.</Quiet>}
      {err && <p role="alert">{err}</p>}<Button type="submit">{has ? "Save" : "Add goal"}</Button>{has && <Button variant="ghost" className="text-heart" onClick={() => { close(); removed ? removed(k) : drop(k) }}>Remove this goal</Button>}
    </form>
  )
}
/** Everything needed to put a removed goal back. */
const drop = (k: string) => {
  const { goals, goalOrder, weightGoal } = get(), { [k]: _, ...rest } = goals, order = goalKeys().filter((x) => x !== k)
  saveAll({ goals: rest, goalOrder: order.length ? order : ["-"], ...(k === "weight" ? { weightGoal: null } : {}) })
  return () => saveAll({ goals, goalOrder, ...(k === "weight" ? { weightGoal } : {}) })
}
function useGoals() {
  const s = useStore(), [open, setOpen] = React.useState<string | null>(null), [undo, setUndo] = React.useState<{ k: string; back: () => void } | null>(null), keys = goalKeys()
  React.useEffect(() => { if (!undo) return; const t = setTimeout(() => setUndo(null), 8000); return () => clearTimeout(t) }, [undo])
  const remove = (k: string) => setUndo({ k, back: drop(k) })
  const free = [...Object.keys(GOALS), ...(personal ? [] : ["weight"])].filter((k) => !keys.includes(k) && (!personal || k !== "water")), mine = (k: string) => !k.startsWith("km") || s.sports.includes(k.slice(2))
  const pick = (k: string) => { if (k !== "weight") return setOpen(k); save("goalOrder", [...keys, "weight"]); setOpen(null); location.hash = "weight" }
  const list = (l: string[]) => <div className="grid gap-2">{l.map((k) => { const [I, c, dark] = look(k); return <button key={k} type="button" onClick={() => pick(k)} className="flex min-h-15 items-center gap-3 rounded-2xl bg-card px-3.5 text-left"><Dot icon={I} color={c} dark={dark} size={36} /><span className="grow"><span className="block font-semibold">{goalName(k)}</span><span className="block text-sm text-muted-foreground">{k === "weight" ? "Your weight and BMI over time" : `For each ${GOALS[k].per}`}</span></span><Plus aria-hidden className="size-5 text-link" /></button> })}</div>
  const more = free.filter((k) => !mine(k))
  const ui = <>
    <Sheet open={open != null} onClose={() => setOpen(null)} title={open ? (open in s.goals ? `${goalName(open)} goal` : `New goal: ${goalName(open).toLowerCase()}`) : "Add a goal"}>{open === "" ? <div className="grid gap-4">{list(free.filter(mine))}{more.length > 0 && <><h3 className="text-[15px] font-semibold">Distance in other sports</h3>{list(more)}</>}{!free.length && <p>You already have every goal there is.</p>}</div> : open && <GoalForm key={open} k={open} close={() => setOpen(null)} removed={remove} />}</Sheet>
    {undo && <div role="status" className="fixed inset-x-4 bottom-[calc(96px+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-[560px] items-center justify-between gap-3 rounded-2xl bg-foreground py-1.5 pr-1.5 pl-4 text-background"><span>{goalName(undo.k)} goal removed</span><button type="button" className="min-h-11 rounded-xl px-4 font-semibold" onClick={() => { undo.back(); setUndo(null) }}>Undo</button></div>}
  </>
  return { keys, setOpen, remove, ui }
}

function Head({ k, edit, children }: { k: string; edit: (k: string) => void; children?: React.ReactNode }) {
  const [I, c, dark] = look(k)
  return <div className="flex items-center gap-3"><Dot icon={I} color={c} dark={dark} size={36} /><div className="min-w-0 grow"><H2 className="flex items-center gap-1.5">{goalName(k)}{(k === "int" || k === "acal") && <Tip id={k === "int" ? "active" : k} />}</H2>{children}</div><Button variant="ghost" size="icon" className="-mr-2" aria-label={`Edit ${goalName(k).toLowerCase()} goal`} onClick={() => edit(k)}><Pencil className="size-4.5" /></Button></div>
}
function Intensity({ g, edit }: { g: number; edit: (k: string) => void }) {
  const [mod, vig] = weekIntensity(0), t = mod + vig, days = Array.from({ length: 7 }, (_, i) => (i > DOW ? null : intensity(DOW - i)[0] + intensity(DOW - i)[1])), mx = Math.max(...days.map((x) => x || 0), 1)
  return (
    <Card>
      <Head k="int" edit={edit} />
      <div className="flex items-end justify-between gap-3"><div className="text-[40px] leading-none font-semibold">{t}<span className="ml-1.5 text-base font-medium">of {g} min</span></div><div className="font-semibold">{t >= g ? "Goal reached" : `${g - t} to go`}</div></div>
      <div className="grid grid-cols-7 items-end gap-2">{days.map((v, i) => <div key={i} className="grid justify-items-center gap-1.5 text-[13px] text-muted-foreground"><span>{v || ""}</span><div className={cn("w-full rounded-lg", v ? "bg-activity" : "bg-activity-tint")} style={{ height: Math.max(6, ((v || 0) / mx) * 64) }} /><span>{"MTWTFSS"[i]}</span></div>)}</div>
      <Quiet>{mod} moderate and {vig / 2} vigorous. Vigorous minutes count double, as most trackers do.</Quiet>
      <details><summary className="min-h-11 cursor-pointer content-center text-[15px] font-semibold text-link">Last eight weeks</summary><Bars label="Intensity minutes for the last eight weeks" height={170} color="var(--activity)" fmt={num} goal={g} data={[7, 6, 5, 4, 3, 2, 1, 0].map((w) => { const x = weekIntensity(w); return { label: w ? `${w}w` : "Now", tip: w ? `Week of ${dayMonth(monday(-w))}` : "This week", a: x[0] + x[1] } })} /></details>
    </Card>
  )
}
export function Goals() {
  const s = useStore(), { keys, setOpen, ui } = useGoals(), mine = keys.filter((k) => k !== "weight" || s.weightGoal), parts = mine.map((k) => (k === "weight" ? goalLine()?.part ?? 0 : Math.min(1, Math.max(0, GOALS[k].now() / s.goals[k])))), all = parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 0          // each goal counts the same, and more than reached is still 100%
  return (
    <Page title="Goals" head={{ tone: "app", name: "Your goals", value: !mine.length ? "None yet" : all > 0.9999 ? "All reached" : `${Math.floor(all * 100)}% there`, part: mine.length ? all : null, icon: Target }}>
      <div className="grid grid-cols-2 gap-3"><Button variant="secondary" onClick={() => setOpen("")}><Plus className="size-5" />Add a goal</Button><Button asChild variant="secondary"><a href="#goals-edit"><ArrowDownUp className="size-4.5" />Edit list</a></Button></div>
      {keys.map((k) => {
        if (k === "weight") return <WeightCard key={k} />
        if (k === "int") return <Intensity key={k} g={s.goals.int} edit={setOpen} />
        const d = GOALS[k], t = s.goals[k], v = d.now(), [, c] = look(k), hit = d.hist ? [1, 2, 3, 4, 5, 6, 7].filter((n) => (d.hist!(n) ?? 0) >= t).length : 0
        return <Card key={k} className="gap-3 py-4"><Head k={k} edit={setOpen}><div className="text-[15px] text-muted-foreground">{amount(k, v)} of {amount(k, t)}</div></Head><Meter value={v / t} className="bg-background" bar="bg-(--bar)" style={{ "--bar": c } as React.CSSProperties} /><Quiet>{d.hist ? `Reached ${v >= t ? "today, and " : ""}on ${hit} of the last 7 days` : `${v >= t ? "Reached. " : ""}Starts again on Monday`}</Quiet></Card>
      })}
      {!keys.length && <Card><H2>No goals yet</H2><p className="text-[15px] text-muted-foreground">One or two small ones are a good start.</p><Button onClick={() => setOpen("")}>Add a goal</Button></Card>}
      {ui}
    </Page>
  )
}
/** Order, change and remove, all in one list. */
export function GoalsEdit({ back = ["goals", "Goals"] }: { back?: [string, string] }) {
  useStore(); const { keys, setOpen, remove, ui } = useGoals(), items: Item[] = keys.map((k) => { const [icon, color, dark] = look(k); return { id: k, name: goalName(k), sub: target(k), icon, color, dark } })
  return (
    <Page title="Your goals" sub="Tap a goal to change it. Drag it, or use the arrows, to move it." back={back}>
      <Arrange items={items} onOrder={(o) => save("goalOrder", o)} onOpen={(k) => (k === "weight" ? (location.hash = "weight") : setOpen(k))} onRemove={remove} />
      <Button variant="secondary" onClick={() => setOpen("")}><Plus className="size-5" />Add a goal</Button>
      <Quiet className="px-1.5">Removing a goal never deletes your data.</Quiet>
      {ui}
    </Page>
  )
}
