import * as React from "react"
import { Card, H2, Quiet } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { cn, num } from "@/lib/utils"

/** How the beta is used. Members are counted by the day; everything else is a total that belongs to nobody. */
type Count = { k: string; n: number; was: number | null }
type Span = { d: string; to: string; n: number }
export type Stats = {
  days: number; since: string; few: number; enough: boolean; members: { all: number; active: number; was: number | null; new: number; week: number }
  active: Span[]; back: { week: number; of: number; n: number }[]; screens: Count[]; did: Count[]; hours: number[]; rated: [number, number] | null; changes: [number, number] | null
  onboarding: { steps: { k: string; n: number; lost: number; time: number | null }[]; time: number | null; right: number; wrong: number; deleted: number; ai: [number, number] | null; codes: { t: string; n: number; done: number; active: number }[] }
  ai: { kinds: { k: string; n: number; in: number; out: number; model: string; cost: number }[]; cost: number; was: number | null; n: number; failed: number; ms: number; people: number; line: Span[] }
  server: { n: number; bad: number; slow: number; phone: number; ms: number }; size: { d: string; n: number }[]
}
const OPENED: Record<string, string> = { today: "Today", workouts: "Workouts", workout: "One workout", goals: "Goals", coach: "Coach", insights: "Insights", insight: "One insight", plan: "Plan", build: "Build a plan", ready: "Training readiness", health: "Health Score", steps: "Steps", calories: "Calories", hrv: "HRV", stress: "Stress", battery: "Body energy", sleep: "Sleep", weight: "Weight", habits: "Drinks and nicotine", settings: "Settings", news: "What's new" }
const DID: Record<string, string> = { question: "Asked the coach", newplan: "Had a plan written", plan: "Saved a plan", sleep: "Typed in a night", weight: "Typed in a weight", habit: "Logged a drink or nicotine", goals: "Changed goals", layout: "Rearranged Today", invite: "Made an invite" }
const KIND: Record<string, string> = { coach: "Coach chat", plan: "Training plans", insights: "Sunday insights", check: "Sunday plan check", patterns: "Pattern search" }
const short = (d: string) => new Date(d + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })
const usd = (n: number) => (n > 0 && n < 0.01 ? "under $0.01" : "$" + n.toFixed(2))
const mb = (n: number) => (n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.round(n / 1e3)} KB`)
const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : "–")
/** 12 (+20%): how it changed against the time before. */
const change = (n: number, was: number | null) => (was == null || (!was && !n) ? "" : !was ? "new" : n === was ? "no change" : `${n > was ? "+" : "−"}${Math.round((Math.abs(n - was) / was) * 100)}%`)
const long = (s: number | null) => (s == null ? "–" : s < 90 ? `${Math.round(s)} seconds` : s < 5400 ? `${Math.round(s / 60)} minutes` : s < 172800 ? `${Math.round(s / 3600)} hours` : `${Math.round(s / 86400)} days`)
const STEPS: Record<string, string> = { created: "Created an account", profile_at: "Added their details", health_at: "Gave consent", goal_at: "Chose goal and sports", plan_at: "Saw their first week", done_at: "Finished setup" }
const sum = (l: number[]) => l.reduce((a, b) => a + b, 0)

/** Upright bars. Tap, hover or use the arrow keys to read one. */
function Bars({ of, label, ends, say }: { of: number[]; label: string; ends: [string, string]; say: (i: number) => string }) {
  const [at, setAt] = React.useState(of.length - 1), top = Math.max(1, ...of), box = React.useRef<HTMLDivElement>(null), i = Math.min(at, of.length - 1)
  const pick = (e: React.PointerEvent) => { const r = box.current!.getBoundingClientRect(); setAt(Math.max(0, Math.min(of.length - 1, Math.floor(((e.clientX - r.left) / r.width) * of.length)))) }
  return (
    <div className="grid gap-2"><p aria-live="polite" className="text-[15px] font-semibold">{say(i)}</p>
      <div ref={box} role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={of.length - 1} aria-valuenow={i} aria-valuetext={say(i)} onPointerDown={pick} onPointerMove={pick} onKeyDown={(e) => { const s = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (s) { e.preventDefault(); setAt(Math.max(0, Math.min(of.length - 1, i + s))) } }} className="flex h-32 touch-pan-y items-end rounded-md border-b">
        {of.map((n, k) => <div key={k} className="flex h-full flex-1 items-end px-px"><div className={cn("mx-auto w-full max-w-6 rounded-t-[4px]", k === i ? "bg-primary" : "bg-(--zone-2)")} style={{ height: n ? `${Math.max(3, (n / top) * 100)}%` : 0 }} /></div>)}</div>
      <div className="flex justify-between text-[13px] text-muted-foreground"><span>{ends[0]}</span><span>{ends[1]}</span></div></div>
  )
}
/** Lying bars with their name and number. */
const Rows = ({ of }: { of: { t: string; n: number; top: number; say?: React.ReactNode; sub?: string; under?: string }[] }) => <ul className="grid gap-3">{of.map((x) => <li key={x.t} className="grid gap-1"><div className="flex items-baseline justify-between gap-3 text-[15px]"><span>{x.t}{x.sub && <span className="text-[13px] text-muted-foreground"> {x.sub}</span>}</span><span className="shrink-0 font-semibold">{x.say ?? num(x.n)}</span></div><div className="h-3 overflow-hidden rounded-[4px] bg-background"><div className="h-full rounded-[4px] bg-primary" style={{ width: `${x.top ? (x.n / x.top) * 100 : 0}%` }} /></div>{x.under && <span className="text-[13px] text-muted-foreground">{x.under}</span>}</li>)}</ul>
const Big = ({ v, k, sub }: { v: string; k: string; sub?: string }) => <div><span className="text-2xl font-semibold">{v}</span> <span className="text-[15px] text-muted-foreground">{k}</span>{sub && <span className="block text-[13px] text-muted-foreground">{sub}</span>}</div>
const Tile = ({ v, k, was }: { v: React.ReactNode; k: string; was?: string }) => <div className="grid content-start gap-1 rounded-3xl bg-card p-4.5"><span className="text-2xl leading-tight font-semibold">{v}</span><span className="text-[15px] text-muted-foreground">{k}</span>{was && <span className="text-[13px] text-muted-foreground">{was}</span>}</div>
const Facts = ({ of }: { of: [string, React.ReactNode][] }) => <dl className="grid grid-cols-[1fr_auto] gap-x-5 gap-y-2 text-[15px]">{of.map(([a, b]) => <React.Fragment key={a}><dt className="text-muted-foreground">{a}</dt><dd className="text-right font-semibold">{b}</dd></React.Fragment>)}</dl>
const Pick = ({ of, on, set, label }: { of: [string, string][]; on: string; set: (x: string) => void; label: string }) => <div role="group" aria-label={label} className="flex gap-1 rounded-full bg-card p-1">{of.map(([k, t]) => <button key={k} type="button" aria-pressed={on === k} onClick={() => set(k)} className={cn("min-h-11 flex-1 rounded-full px-3 text-[15px] font-semibold", on === k ? "bg-primary text-white" : "text-muted-foreground")}>{t}</button>)}</div>

/** The three quiet hours in a row, for an update. */
const quiet = (h: number[]) => { let best = 0, least = Infinity; for (let i = 0; i < 24; i++) { const n = h[i] + h[(i + 1) % 24] + h[(i + 2) % 24]; if (n < least) { least = n; best = i } } const p = (x: number) => String(x % 24).padStart(2, "0") + ":00"; return `${p(best)} to ${p(best + 3)}` }

export function StatsPage({ demo, get, say }: { demo: boolean; get: (days: number) => Promise<Stats>; say: (t: string) => void }) {
  const [days, setDays] = React.useState("30"), [s, setS] = React.useState<Stats | null>(null), [bad, setBad] = React.useState(""), [kind, setKind] = React.useState("screens"), [all, setAll] = React.useState(false), [part, setPart] = React.useState("start")
  React.useEffect(() => { let live = true; setBad(""); get(+days).then((x) => live && setS(x)).catch((e: Error) => live && setBad(e.message)); return () => { live = false } }, [days])
  const head = <Pick label="Time" of={[["7", "7 days"], ["30", "30 days"], ["90", "90 days"]]} on={days} set={setDays} />
  if (!s) return <>{head}<p className="px-1.5">{bad || "Loading…"}</p></>
  const m = s.members, o = s.onboarding, began = o.steps[0].n, ended = o.steps[o.steps.length - 1].n, a = s.ai, vs = (n: number, was: number | null) => { const c = change(n, was); return c ? `${c} against the ${s.days} days before` : undefined }
  const span = (x: Span) => (x.d === x.to ? short(x.d) : `${short(x.d)} to ${short(x.to)}`), ends = (l: Span[]): [string, string] => [short(l[0].d), l[l.length - 1].d === l[l.length - 1].to ? "Today" : `Week from ${short(l[l.length - 1].d)}`]
  const names = kind === "screens" ? OPENED : DID, list = kind === "screens" ? s.screens : s.did, some = all ? list : list.slice(0, 6), total = sum(list.map((x) => x.n)), came = s.back.filter((x) => x.of), visits = sum(s.hours)
  const share = (x: [number, number] | null, t: string) => { const [y, n] = x ?? [0, 0]; return y + n ? { t, n: y, top: y + n, sub: `${y} of ${y + n}`, say: pct(y, y + n) } : { t, n: 0, top: 0, say: "No answers yet" } }
  const grew = s.size.length > 1 ? s.size[s.size.length - 1].n - s.size[0].n : null, of = (n: number, x: number) => `${num(n)} (${pct(n, x)})`
  return (
    <>
      {head}{bad && <p role="alert" className="px-1.5 text-[15px] font-semibold text-(--heart)">{bad}</p>}
      <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
        <Tile v={num(began)} k="New accounts" />
        <Tile v={pct(ended, began)} k="Finished setup" was={began ? `${ended} of ${began}` : undefined} />
        <Tile v={pct(m.active, m.all)} k="Active members" was={[`${m.active} of ${m.all}`, change(m.active, m.was)].filter(Boolean).join(", ")} />
        <Tile v={m.active ? m.week : "–"} k="Days a week, each active member" />
      </div>
      <Pick label="Part" of={[["start", "Onboarding"], ["use", "Usage"], ["ai", "AI"], ["server", "Server"]]} on={part} set={setPart} />
      <div className="grid items-start gap-3.5 md:grid-cols-2">
        {part === "start" && <>
          <Card><H2>How far new people come</H2>{began ? <Rows of={o.steps.map((x) => ({ t: STEPS[x.k], n: x.n, top: began, say: of(x.n, began), under: x.lost ? `${x.lost} ${x.lost === 1 ? "person" : "people"} stopped before this (${pct(x.lost, x.n + x.lost)})` : "" }))} /> : <p className="text-[15px]">Nobody joined in this time.</p>}<Quiet>Everybody who joined in the last {s.days} days, and how far they are today.</Quiet></Card>
          <Card><H2>How long it takes</H2><Facts of={[...o.steps.slice(1).map((x): [string, string] => [STEPS[x.k], long(x.time)]), ["All of it", long(o.time)]]} /><Quiet>The time of the person in the middle, from one step to the next.</Quiet></Card>
          <Card><H2>By invite code</H2>{o.codes.length ? <div className="overflow-x-auto"><table className="w-full text-[15px]"><thead><tr className="text-left text-[13px] text-muted-foreground"><th className="py-1 font-medium">Code</th><th className="py-1 pl-2 text-right font-medium">Joined</th><th className="py-1 pl-2 text-right font-medium">Finished</th><th className="py-1 pl-2 text-right font-medium">Active</th></tr></thead><tbody>{o.codes.map((c) => <tr key={c.t} className="border-t"><td className="py-2 wrap-anywhere">{c.t}</td><td className="py-2 pl-2 text-right">{c.n}</td><td className="py-2 pl-2 text-right">{pct(c.done, c.n)}</td><td className="py-2 pl-2 text-right font-semibold">{pct(c.active, c.n)}</td></tr>)}</tbody></table></div> : <p className="text-[15px]">Nobody joined in this time.</p>}<Quiet>Active means here in the last 7 days.</Quiet></Card>
          <Card><H2>Around the sign-up</H2><Facts of={[["Started to sign up", o.right ? num(o.right) : "–"], ["Then made an account", o.right ? pct(Math.min(began, o.right), o.right) : "–"], ["Codes that did not work", num(o.wrong)], ["Allowed AI coaching", o.ai ? `${pct(o.ai[0], o.ai[1])} of ${o.ai[1]}` : `From ${s.few} members`], ["Deleted their account", num(o.deleted)]]} /></Card>
        </>}
        {part === "use" && <>
          <Card><H2>{s.days > 30 ? "Active members a week" : "Active members a day"}</H2><Bars key={days} of={s.active.map((x) => x.n)} label="Active members" ends={ends(s.active)} say={(i) => `${span(s.active[i])}: ${s.active[i].n} of ${m.all} (${pct(s.active[i].n, m.all)})`} /></Card>
          <Card><H2>Do they come back?</H2>{came.length ? <Rows of={came.map((x) => ({ t: `Week ${x.week} after joining`, n: x.n, top: x.of, sub: `${x.n} of ${x.of}`, say: pct(x.n, x.of) }))} /> : <p className="text-[15px]">This starts two weeks after the first member joins.</p>}<Quiet>Members who joined in the last 90 days.</Quiet></Card>
          {s.enough ? <>
            <Card><H2>What gets used</H2><div className="rounded-full bg-background"><Pick label="What to count" of={[["screens", "Opened"], ["did", "Did"]]} on={kind} set={(x) => { setKind(x); setAll(false) }} /></div>{list.length ? <Rows of={some.map((x) => ({ t: names[x.k] ?? x.k, n: x.n, top: list[0].n, say: of(x.n, total), under: change(x.n, x.was) && `${change(x.n, x.was)} against the time before` }))} /> : <p className="text-[15px]">Nothing yet.</p>}{list.length > some.length && <Button size="sm" variant="ghost" className="justify-self-start px-0" onClick={() => setAll(true)}>Show all {list.length}</Button>}<Quiet>The percentage is the share of all {num(total)}.</Quiet></Card>
            <Card><H2>Does the advice help?</H2><Rows of={[share(s.rated, "Insights marked useful"), share(s.changes, "Plan changes accepted")]} /></Card>
            <Card><H2>When they use it</H2><Bars of={s.hours} label="Visits by the hour" ends={["00:00", "23:00"]} say={(i) => `${String(i).padStart(2, "0")}:00: ${num(s.hours[i])} ${s.hours[i] === 1 ? "visit" : "visits"} (${pct(s.hours[i], visits)})`} />{visits >= 50 && <p className="text-[15px]">Quiet time for an update: <b className="font-semibold">{quiet(s.hours)}</b></p>}</Card>
          </> : <Card><H2>What gets used</H2><p className="text-[15px]">This appears when at least {s.few} members were active in the chosen time. Now it is {m.active}. With fewer, a total would show what one person does.</p></Card>}
        </>}
        {part === "ai" && <Card><H2>AI answers and cost</H2><div className="grid grid-cols-2 gap-3"><Big v={num(a.n)} k="answers" /><Big v={usd(a.cost)} k="estimated" sub={vs(a.cost, a.was)} /></div><Bars key={"a" + days} of={a.line.map((x) => x.n)} label="AI answers" ends={ends(a.line)} say={(i) => `${span(a.line[i])}: ${num(a.line[i].n)} ${a.line[i].n === 1 ? "answer" : "answers"}`} />
          {a.kinds.length > 0 && <table className="w-full text-[15px]"><thead><tr className="text-left text-[13px] text-muted-foreground"><th className="py-1 font-medium">For</th><th className="py-1 text-right font-medium">Answers</th><th className="py-1 text-right font-medium">Cost</th></tr></thead><tbody>{a.kinds.map((x) => <tr key={x.k} className="border-t"><td className="py-2">{KIND[x.k] ?? x.k}</td><td className="py-2 text-right">{of(x.n, a.n)}</td><td className="py-2 text-right font-semibold">{usd(x.cost)} <span className="font-normal text-muted-foreground">({pct(x.cost, a.cost)})</span></td></tr>)}</tbody></table>}
          <Facts of={[["People who used AI", num(a.people)], ["Cost for each of them", a.people ? usd(a.cost / a.people) : "–"], ["Average time for an answer", a.ms ? `${(a.ms / 1000).toFixed(1)} seconds` : "–"], ["Failed", of(a.failed, a.n)]]} />
          <Quiet>Includes your own use. Each answer counts with the price its model had at that moment. Your bill in the Claude Console is what counts.</Quiet></Card>}
        {part === "server" && <Card><H2>Server</H2><Facts of={[["Requests", num(s.server.n)], ["Worked", s.server.n ? `${(Math.floor((1 - s.server.bad / s.server.n) * 1000) / 10).toFixed(1)}%` : "–"], ["Average answer", `${num(s.server.ms)} ms`], ["Slower than 3 seconds", num(s.server.slow)], ["Faults on phones", num(s.server.phone)], ["Data", s.size.length ? mb(s.size[s.size.length - 1].n) : "–"], ["Growth in this time", grew == null ? "–" : grew > 0 ? `+${mb(grew)} (${pct(grew, s.size[0].n)})` : "None"]]} /><Quiet>Includes your own use. The debug log under System says what went wrong.</Quiet></Card>}
      </div>
      <div className="grid justify-items-start gap-3 px-1.5">{demo ? <Button size="sm" variant="secondary" onClick={() => say("Example: this saves a spreadsheet file")}>Download these numbers</Button> : <a href={`/api/admin/stats.csv?days=${days}`} download className="inline-flex h-11 items-center rounded-full bg-secondary px-4.5 text-[15px] font-semibold text-secondary-foreground">Download these numbers</a>}
        <Quiet>Counted since {short(s.since)}. Your own use is left out, except for AI and the server. No health data is used here.</Quiet></div>
    </>
  )
}
