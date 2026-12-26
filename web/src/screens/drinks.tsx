import * as React from "react"
import { Beer, Coffee, CupSoda, GlassWater, Cigarette, CircleDot, Flame, Martini, Milk, Pill, Plus, Wine, Wind, X, Zap, type LucideIcon } from "lucide-react"
import { Card, H2, KV, Quiet } from "@/components/kit"
import type { Head } from "@/components/head"
import { Button } from "@/components/ui/button"
import { Field, Input } from "@/components/ui/field"
import { Choice } from "@/components/ui/toggle-group"
import { Sheet } from "@/components/ui/drawer"
import { addDrink, day, get, removeDrink, useStore, type Drink, type Kind } from "@/lib/store"
import { TODAY, cn, key, num } from "@/lib/utils"

type Preset = [name: string, amount: number, size: string, icon: LucideIcon, what?: string]
/** Typical amounts. Nicotine is counted in times, because what a body takes in varies too much to give in milligrams. Caffeine: Mayo Clinic's table. Alcohol: size times strength times 0.789 g per ml. */
export const DRINKS: Record<Kind, { name: string; id: string; icon: LucideIcon; color: string; soft: string; presets: Preset[] }> = {
  water: { name: "Water", id: "water", icon: GlassWater, color: "var(--primary)", soft: "var(--secondary)", presets: [["Glass", 250, "250 ml", GlassWater], ["Bottle", 500, "500 ml", Milk], ["Big bottle", 750, "750 ml", Milk]] },
  caffeine: { name: "Caffeine", id: "caffeine", icon: Coffee, color: "var(--primary)", soft: "var(--secondary)", presets: [["Espresso", 63, "about 63 mg", Coffee], ["Coffee", 96, "about 96 mg", Coffee], ["Black tea", 48, "about 48 mg", Coffee], ["Cola", 46, "about 46 mg", CupSoda], ["Energy drink", 80, "about 80 mg", Zap]] },
  alcohol: { name: "Alcohol", id: "alcohol", icon: Wine, color: "var(--primary)", soft: "var(--secondary)", presets: [["Beer", 13, "330 ml, 5%", Beer], ["Wine", 14.2, "150 ml, 12%", Wine], ["Spirit", 12.6, "40 ml, 40%", Martini]] },
  nicotine: { name: "Nicotine", id: "nicotine", icon: Cigarette, color: "var(--primary)", soft: "var(--secondary)", presets: [["Cigarette", 1, "one", Cigarette, "cigarette"], ["Vape", 1, "one session", Wind, "vape"], ["Heated tobacco", 1, "one stick", Flame, "heated"], ["Pouch", 1, "one", CircleDot, "pouch"], ["Nicotine gum", 1, "one piece", Pill, "gum"]] },
}
export const litres = (ml: number) => `${ml ? (ml / 1000).toFixed(ml % 100 ? 2 : 1) : 0} L`
export const units = (g: number) => String(+(g / 10).toFixed(1))
export const times = (n: number) => `${num(n)} time${n === 1 ? "" : "s"}`
const amount = (k: Kind, n: number) => (k === "water" ? `${num(n)} ml` : k === "caffeine" ? `${num(n)} mg` : k === "nicotine" ? times(n) : `${units(n)} standard drink${units(n) === "1" ? "" : "s"}`)
const clock = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` }
export const waterGoal = () => get().goals.water || 2000
export const drank = (k: Kind) => { const d = day(0); return (k === "water" ? d.water : k === "caffeine" ? d.caf : k === "nicotine" ? d.nic : d.alc) ?? 0 }
const quick = (k: Kind, n: number, what?: string) => addDrink(`${key(TODAY)}T${clock()}`, k, n, what)

function Presets({ kind, done }: { kind: Kind; done?: () => void }) {
  const x = DRINKS[kind]
  return <div className="grid grid-cols-3 gap-2.5">{x.presets.map(([n, a, s, I, w]) => <button key={n} type="button" onClick={() => { quick(kind, a, w); done?.() }} className="grid min-h-24 content-center justify-items-center gap-1 rounded-2xl px-1.5 py-3 text-center" style={{ background: x.soft }}><span aria-hidden className="grid size-9 place-items-center rounded-full text-white" style={{ background: x.color }}><I size={19} strokeWidth={2} /></span><span className="text-[15px] leading-tight font-semibold">{n}</span><span className="text-[13px] leading-tight text-muted-foreground">{s}</span></button>)}</div>
}
/** One tap on a usual drink, or the exact amount and time. */
export function AddDrink({ kind, close, exact }: { kind: Kind; close: () => void; exact?: boolean }) {
  const [v, setV] = React.useState({ n: "", p: "", d: key(TODAY), t: clock() }), [err, setErr] = React.useState(""), [more, setMore] = React.useState(!!exact), [what, setWhat] = React.useState("cigarette"), nic = kind === "nicotine"
  const on = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => { setV({ ...v, [k]: e.target.value }); setErr("") }, val = (s: string) => parseFloat(s.replace(",", "."))
  const save = () => {
    const a = val(v.n), p = val(v.p), n = kind === "alcohol" ? a * (p / 100) * 0.789 : a
    if (kind === "alcohol" ? !(a >= 10 && a <= 3000) || !(p >= 0.5 && p <= 80) : !(a >= (kind === "water" ? 10 : 1) && a <= (nic ? 60 : kind === "water" ? 5000 : 2000)) || (nic && a % 1 !== 0)) return setErr(kind === "alcohol" ? "Enter the size in ml and the strength in %, for example 330 and 5." : kind === "water" ? "Enter an amount between 10 and 5,000 ml." : nic ? "Enter a whole number between 1 and 60." : "Enter an amount between 1 and 2,000 mg.")
    if (!v.d || !v.t || v.d > key(TODAY) || (v.d === key(TODAY) && v.t > clock())) return setErr("Choose a time that has passed.")
    addDrink(`${v.d}T${v.t}`, kind, Math.max(0.5, Math.round(n * 10) / 10), nic ? what : undefined); close()
  }
  return (
    <div className="grid gap-4">
      {!exact && <Presets kind={kind} done={close} />}
      {!more ? <Button variant="ghost" onClick={() => setMore(true)}>{nic ? "Several, or another time" : "Other amount or time"}</Button> :
        <form className="grid gap-4" noValidate onSubmit={(e) => { e.preventDefault(); save() }}>
          {nic && <Choice label="What it was" value={what} onChange={setWhat} options={DRINKS.nicotine.presets.map((p) => [p[4]!, p[0]])} />}
          {kind === "alcohol" ? <div className="grid grid-cols-2 gap-3.5"><Field label="Size, in ml"><Input id="k-n" inputMode="decimal" autoComplete="off" placeholder="330" value={v.n} onChange={on("n")} /></Field><Field label="Strength, in %"><Input id="k-p" inputMode="decimal" autoComplete="off" placeholder="5" value={v.p} onChange={on("p")} /></Field></div>
            : <Field label={nic ? "How many" : kind === "water" ? "Amount, in ml" : "Caffeine, in mg"}><Input id="k-n" inputMode="decimal" autoComplete="off" placeholder={nic ? "3" : kind === "water" ? "330" : "75"} value={v.n} onChange={on("n")} /></Field>}
          <div className="grid grid-cols-2 gap-3.5"><Field label="Day"><Input id="k-d" type="date" max={key(TODAY)} value={v.d} onChange={on("d")} /></Field><Field label="Time"><Input id="k-t" type="time" value={v.t} onChange={on("t")} /></Field></div>
          {err && <p role="alert">{err}</p>}<Button type="submit">Save</Button>
        </form>}
    </div>
  )
}

/** The small counters on Today. Each opens its own page; the plus adds one. From three on they sit in a row that moves sideways, with the next one peeking in. */
export function DrinksCard({ kinds }: { kinds: Kind[] }) {
  useStore(); const [add, setAdd] = React.useState<Kind | null>(null), many = kinds.length > 2
  return (
    <div className="col-span-2 min-w-0">
      <div className={cn("grid gap-2.5", many && "side -mx-4 auto-cols-[38%] grid-flow-col overflow-x-auto px-4 snap-x snap-proximity scroll-px-4")} style={many ? undefined : { gridTemplateColumns: `repeat(${kinds.length}, minmax(0, 1fr))` }}>
      {kinds.map((k) => { const x = DRINKS[k], n = drank(k), I = x.icon; return (
        <div key={k} className="relative grid snap-start content-start gap-2 rounded-[24px] bg-card px-3 pt-3.5 pb-3 max-[359px]:px-2">
          <a href={"#stat-" + x.id} className="grid gap-2 after:absolute after:inset-0 after:rounded-[24px]"><h3 className="flex items-center gap-1 text-[15px] leading-tight max-[379px]:text-[14px] max-[339px]:text-[12.5px]"><I aria-hidden size={18} strokeWidth={2.2} className="shrink-0" style={{ color: "var(--link)" }} />{x.name}</h3>
            <span className="text-[24px] leading-none font-semibold whitespace-nowrap max-[359px]:text-[20px]">{k === "water" ? litres(n) : k === "caffeine" ? <>{num(n)}<span className="ml-0.5 text-sm font-medium">mg</span></> : <>{k === "nicotine" ? num(n) : units(n)}<span className="ml-1 text-sm font-medium">{k === "nicotine" ? (n === 1 ? "time" : "times") : units(n) === "1" ? "drink" : "drinks"}</span></>}</span></a>
          <button type="button" aria-label={`Add ${x.name.toLowerCase()}`} onClick={() => setAdd(k)} className="relative z-10 mt-1 grid min-h-11 place-items-center rounded-full bg-secondary text-secondary-foreground"><Plus aria-hidden size={20} strokeWidth={2.4} /></button>
        </div>) })}
      </div>
      <Sheet open={!!add} onClose={() => setAdd(null)} title={add ? `Add ${DRINKS[add].name.toLowerCase()}` : ""}>{add && <AddDrink key={add} kind={add} close={() => setAdd(null)} />}</Sheet>
    </div>
  )
}

const FACT: Record<Kind, string> = {
  water: "European guidance is about 2 litres of drinks a day for men and 1.6 for women, and more in heat or when you train. If a doctor has given you a limit, follow that.",
  caffeine: "For most adults, up to 400 mg a day is not usually linked to harm (US FDA). In pregnancy the usual limit is 200 mg. The amounts here are typical ones: real drinks vary.",
  alcohol: "One standard drink here is 10 g of pure alcohol. The World Health Organization says no amount is safe for your health, so less is better. If cutting down is hard, a doctor can help.",
  nicotine: "Cigarettes do the most harm. Vapes, heated tobacco and pouches are not harmless and keep the habit going. Nicotine gum is a medicine for stopping, so it does not lower your Health Score. A pharmacist or doctor can help you stop.",
}
/** The top of a drink's own page: today, quick buttons and what was logged. */
export function drinkHead(kind: Kind): Head {
  const x = DRINKS[kind], n = drank(kind), list = get().drinks.filter((d) => d.kind === kind && d.at.slice(0, 10) === key(TODAY)).reverse(), late = list.filter((d) => d.at.slice(11, 13) >= "14").reduce((q, d) => q + d.n, 0)
  const line = kind === "water" ? (n >= waterGoal() ? "Goal reached" : `${litres(waterGoal() - n)} to your goal of ${litres(waterGoal())}`) : kind === "caffeine" ? (!list.length ? "Nothing logged today" : `Last one at ${list[0].at.slice(11, 16)}${late ? `, ${num(late)} mg after 2 pm` : ""}`) : !list.length ? "Nothing logged today" : kind === "nicotine" ? `Last one at ${list[0].at.slice(11, 16)}` : `${num(n)} g of pure alcohol`
  return { tone: "app", name: x.name, tip: kind, icon: x.icon, value: kind === "water" ? litres(n) : kind === "caffeine" ? `${num(n)} mg` : kind === "nicotine" ? times(n) : `${units(n)} drink${units(n) === "1" ? "" : "s"}`, line, part: kind === "water" ? n / waterGoal() : null }
}
export function DrinkToday({ kind }: { kind: Kind }) {
  const s = useStore(), [open, setOpen] = React.useState(false), x = DRINKS[kind], list = s.drinks.filter((d) => d.kind === kind && d.at.slice(0, 10) === key(TODAY)).reverse()
  const seven = [0, 1, 2, 3, 4, 5, 6].map((i) => day(i)).filter((d) => d.alc != null)
  const name = (d: Drink) => x.presets.find((p) => (kind === "nicotine" ? p[4] === d.what : p[1] === d.n))?.[0] ?? x.name
  return (
    <>
      <Card><H2>Add</H2>
        <Presets kind={kind} /><Button variant="ghost" size="sm" onClick={() => setOpen(true)}>{kind === "nicotine" ? "Several, or another time" : "Other amount or time"}</Button></Card>
      {list.length > 0 && <Card className="gap-1 py-3.5"><H2>Logged today</H2><ul>{list.map((d) => <li key={d.id} className="flex min-h-12 items-center gap-3 border-b last:border-0"><span className="w-12 text-[15px] text-muted-foreground">{d.at.slice(11, 16)}</span><span className="grow">{name(d)}<span className="ml-2 text-[15px] text-muted-foreground">{amount(kind, d.n)}</span></span><Button variant="ghost" size="icon" className="-mr-3" aria-label={`Remove ${name(d)} at ${d.at.slice(11, 16)}`} onClick={() => removeDrink(d)}><X /></Button></li>)}</ul></Card>}
      {kind === "alcohol" && seven.length > 0 && <Card className="grid-cols-2"><KV v={units(seven.reduce((q, d) => q + (d.alc ?? 0), 0))} k="Drinks, last 7 days" /><KV v={seven.filter((d) => !d.alc).length} k={`Days without, of ${seven.length} logged`} /></Card>}
      {kind === "nicotine" && seven.length > 0 && <Card className="grid-cols-2"><KV v={num(seven.reduce((q, d) => q + (d.nic ?? 0), 0))} k="Times, last 7 days" /><KV v={seven.filter((d) => !d.nic).length} k={`Days without, of ${seven.length} logged`} /></Card>}
      <Sheet open={open} onClose={() => setOpen(false)} title={`Add ${x.name.toLowerCase()}`}>{open && <AddDrink exact kind={kind} close={() => setOpen(false)} />}</Sheet>
    </>
  )
}
export const DrinkFact = ({ kind }: { kind: Kind }) => <Quiet className="px-1.5">{FACT[kind]}</Quiet>
