import * as React from "react"
import { ChevronRight } from "lucide-react"
import { Area2, Card, H2, KV, Meter, Page, Quiet } from "@/components/kit"
import { From } from "@/components/head"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/field"
import { Sheet } from "@/components/ui/drawer"
import { Tip } from "@/components/ui/tip"
import { OWN, Signals, readyHead } from "./ready"
import { clearChat, day, feedback, get, keepChat, planWeek, readiness, save, useStore, type Insight } from "@/lib/store"
import { canConnect, personal, useMe } from "@/lib/account"
import { ask, changeWeek, coachPrompt, errorText, own } from "@/lib/ai"
import { LEARN, learned } from "@/lib/quiet"
import { cn, DOW, clamp, dayMonth, daysAgo, hm, key, longDate, num, parseDay } from "@/lib/utils"

type Turn = { q: string; a: string; error?: string; id?: number; at?: number }
// questions of this visit, kept outside the screen; answered ones are also saved with the account
export const talk: { turns: Turn[]; busy: boolean; about?: Insight; draft: string } = { turns: [], busy: false, draft: "" }
const subs = new Set<() => void>(), ping = () => subs.forEach((f) => f())
const turns = (): Turn[] => { const old = get().chat; return [...old, ...talk.turns.filter((t) => !t.id || !old.some((c) => c.id === t.id))] }
export async function askCoach(q: string, about?: Insight) {
  q = q.trim(); if (!q || talk.busy) return
  const before = turns().filter((t) => t.a && !t.error), turn: Turn = { q, a: "", at: Math.floor(Date.now() / 1000) }
  if (about) talk.about = about
  talk.turns = [...talk.turns, turn]; talk.busy = true; talk.draft = ""; ping()
  try { const o = await ask(coachPrompt(q, before, talk.about), (t) => { turn.a = t; ping() }, q); turn.a = o.text; turn.id = o.chat ?? Date.now(); keepChat({ id: turn.id, at: turn.at!, q, a: o.text }) } catch (e) { turn.error = errorText(e) }
  talk.busy = false; ping()
}

/** Coach and Insights share one place in the bottom bar, so both names are always in sight. */
function CoachTabs({ on }: { on: "coach" | "insights" }) {
  const n = fresh().length
  return <nav aria-label="Coach and insights" className="grid grid-cols-2 gap-1 rounded-full bg-secondary p-1">{([["coach", "Ask the coach"], ["insights", "Insights"]] as const).map(([k, t]) => <a key={k} href={"#" + k} aria-current={on === k ? "page" : undefined} className={cn("flex min-h-11 items-center justify-center gap-2 rounded-full text-[15px] font-semibold", on === k ? "bg-card" : "text-secondary-foreground")}>{t}{k === "insights" && on !== k && n > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-[13px] text-white">{n} new</span>}</a>)}</nav>
}
export const fresh = () => { const s = get(); return s.insights.filter((i) => i.id > s.seen && !i.gone && i.fb !== "no") }
export function Coach() {
  const me = useMe(), s = useStore(), [, tick] = React.useReducer((x: number) => x + 1, 0), [how, setHow] = React.useState(false), [all, setAll] = React.useState(false), [wipe, setWipe] = React.useState(false), list = turns(), seen = all ? list : list.slice(-Math.max(3, talk.turns.length)), end = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => { subs.add(tick); return () => { subs.delete(tick) } }, [])
  React.useEffect(() => { if (list.length) end.current?.scrollIntoView({ block: "end" }) }, [list.length, talk.busy])
  const r = readiness(), d = day(0)
  const send = (q: string) => askCoach(q)
  return (
    <Page title="Coach" head={readyHead()}>
      <CoachTabs on="coach" />
      <Card>
        <div className="grid grid-cols-2 gap-2"><KV v={d.sleep ? hm(d.sleep) : "–"} k="Sleep" /><KV v={d.rhr ?? "–"} k="Resting HR" /></div>
        <p className="text-[15px]">{r.why}</p>
        <Button variant="ghost" size="sm" className="-mx-4 -my-2 w-fit" onClick={() => setHow(true)}>How readiness is calculated</Button>
      </Card>
      {list.length > seen.length && <Button variant="ghost" size="sm" className="justify-self-center" onClick={() => setAll(true)}>Show {list.length - seen.length} earlier {list.length - seen.length === 1 ? "question" : "questions"}</Button>}
      {seen.map((t, i) => <React.Fragment key={t.id ?? "n" + i}>{t.at && (!i || key(new Date(t.at * 1000)) !== key(new Date((seen[i - 1].at ?? 0) * 1000))) && <Quiet className="justify-self-center">{when(key(new Date(t.at * 1000)))}</Quiet>}
        <div className="max-w-[80%] justify-self-end rounded-3xl rounded-br-md bg-primary px-4.5 py-3.5 text-white wrap-anywhere">{t.q}</div>
        <Card aria-live="polite"><p className="whitespace-pre-wrap wrap-anywhere">{t.a || t.error || (s.server ? "Looking at your data…" : "Looking at the sample data…")}</p>{t.a && t.error && <Quiet>{t.error}</Quiet>}</Card>
      </React.Fragment>)}
      {!list.length && <div className="flex flex-wrap gap-2.5">{["What should I do today?", "What is holding my recovery back?", "How is my training balance?"].map((q) => <button key={q} type="button" onClick={() => send(q)} className="min-h-11 rounded-full border border-input/60 bg-card px-4 text-left text-[15px] font-medium">{q}</button>)}</div>}
      <form className="flex gap-2.5" onSubmit={(e) => { e.preventDefault(); send(talk.draft) }}><Input id="ask" aria-label="Ask the coach" placeholder="Ask the coach" maxLength={600} className="rounded-full px-4.5" value={talk.draft} onChange={(e) => { talk.draft = e.target.value; tick() }} /><Button type="submit" disabled={talk.busy}>Send</Button></form>
      {!s.coach && <Quiet className="px-1.5">{personal ? "Answers need a Claude API key on your server." : me?.aiShut ? `${me.aiShut} does not allow its data to go to an AI, so the coach is off for you.` : me?.ai ? "The coach is not available yet." : <>AI coaching is off. <a href="#set-coach" className="font-semibold text-link">Turn it on in the settings</a></>}</Quiet>}
      <Quiet className="px-1.5">The coach is an AI (Claude by Anthropic), not a person, and it can be wrong. It knows your plan, your last 14 days and your averages of the past year. Training guidance only, not medical advice.</Quiet>
      {list.length > 0 && !talk.busy && (wipe ? <div className="grid gap-3 rounded-3xl bg-card p-5"><p>Delete all questions and answers? This cannot be undone.</p><div className="grid grid-cols-2 gap-3"><Button onClick={() => { talk.turns = []; talk.about = undefined; clearChat(); setWipe(false); setAll(false) }}>Delete chat</Button><Button variant="secondary" onClick={() => setWipe(false)}>Keep it</Button></div></div> : <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => setWipe(true)}>Delete chat</Button>)}
      <div ref={end} className="scroll-mb-32" />
      <Sheet open={how} onClose={() => setHow(false)} title="Training readiness">
        <div className="grid gap-4"><Signals /><Quiet>{OWN()}</Quiet></div>
      </Sheet>
    </Page>
  )
}

const when = (m: string) => { const n = daysAgo(parseDay(m)); return n <= 0 ? "Today" : n === 1 ? "Yesterday" : dayMonth(parseDay(m)) }
const lasting = (i: Insight) => !i.live && !i.gone && i.fb !== "no"
/** Three dots and a word. Older insights without a stage count as likely. */
function Sure({ i, small }: { i: Insight; small?: boolean }) {
  const n = i.live ? 0 : i.stage ?? 2
  return <span className={cn("flex items-center gap-2", small ? "text-sm" : "text-lg font-semibold")}>{n > 0 && <span aria-hidden className="flex gap-1">{[1, 2, 3].map((k) => <span key={k} className={cn("size-2.5 rounded-full", k <= n ? "bg-link" : "border-[1.5px] border-link")} />)}</span>}<span>{n ? ["Early sign", "Likely", "Solid"][n - 1] : "Clear change"}{small && <span className="text-muted-foreground">, from {i.based}</span>}</span></span>
}
/** Every insight has the same four parts: what, how much, how sure, and what to try. */
function Item({ i, isNew }: { i: Insight; isNew: boolean }) {
  return (
    <a href={"#insight-" + i.id} className="grid gap-2 rounded-3xl bg-card px-5 py-4.5">
      <span className="flex items-center justify-between gap-2"><Area2 area={i.area} />{isNew ? <span className="rounded-full bg-primary px-2.5 text-[13px] leading-6 font-semibold text-white">{i.news || "New"}</span> : <ChevronRight aria-hidden className="size-4.5 text-muted-foreground" />}</span>
      <span className="text-[19px] leading-snug font-semibold">{i.title}</span>
      <span className="text-base">{i.short || i.text}</span>
      <Sure i={i} small />
      <span className="mt-1 rounded-2xl bg-background px-3.5 py-2.5 text-[15px] leading-snug"><b className="font-semibold">Try: </b>{i.tip.replace(/^try (?:to )?(.)/i, (_, c) => c.toUpperCase())}</span>
    </a>
  )
}
/** The first weeks: what the app already knows, and how far it is to the first patterns. */
function Learning({ n }: { n: number }) {
  const all = Array.from({ length: 28 }, (_, i) => day(i)), usual = (k: "sleep" | "hrv" | "rhr" | "stress" | "steps", show: (v: number) => string) => { const v = all.map((d) => d[k]).filter((x): x is number => x != null); return v.length < 3 ? null : show(v.reduce((a, b) => a + b, 0) / v.length) }
  const list = ([["Sleep a night", usual("sleep", hm)], ["HRV", usual("hrv", (v) => `${num(v)} ms`)], ["Resting HR", usual("rhr", (v) => `${num(v)} bpm`)], ["Stress", usual("stress", num)], ["Steps a day", usual("steps", num)]] as [string, string | null][]).filter((x) => x[1])
  return (
    <Card><div><H2>Getting to know you</H2><Quiet className="mt-1">{n < LEARN ? `Day ${n} of ${LEARN}. The first signs can show up from about week 3, clear patterns after about 10 weeks.` : "Nothing stands out yet. The app only shows what clearly differs, and looks again every Sunday."}</Quiet></div>
      {n < LEARN && <Meter value={n / LEARN} className="bg-secondary" bar="bg-primary" />}
      {list.length > 0 && <><p className="font-semibold">Your usual so far</p><div className="grid grid-cols-3 gap-x-3 gap-y-4 max-[359px]:grid-cols-2">{list.map(([k, v]) => <KV key={k} v={<span className="text-xl">{v}</span>} k={k} />)}</div></>}
    </Card>
  )
}
export function Insights() {
  const s = useStore(), [was] = React.useState(s.seen), none = !personal && !s.hasData, n = learned()
  React.useEffect(() => { const top = Math.max(0, ...s.insights.map((i) => i.id)); if (top > s.seen) save("seen", top) }, [])
  const isNew = (i: Insight) => i.id > was && !i.gone && i.fb !== "no", now = s.insights.filter((i) => i.live && i.fb !== "no" && daysAgo(parseDay(i.made)) < 7)
  const kinds = new Set<string>(), mine = s.insights.filter((i) => lasting(i) && !kinds.has(i.kind) && kinds.add(i.kind)).sort((a, b) => +isNew(b) - +isNew(a) || (b.stage ?? 2) - (a.stage ?? 2) || b.id - a.id)
  const old = s.insights.filter((i) => !now.includes(i) && !mine.includes(i) && !lasting(i)).slice(0, 20), head = "px-1.5 pt-2 text-lg font-semibold"
  return (
    <Page title="Insights" tip="insight" head={readyHead()}>
      <CoachTabs on="insights" />
      {s.week && <section className="grid gap-1 rounded-3xl bg-secondary px-5 py-4.5 text-secondary-foreground"><h2 className="text-base">Week to {longDate(parseDay(s.week.made))}</h2><p className="text-[15px]">{s.week.text}</p></section>}
      {none ? <Card><H2>Insights need your data</H2><p className="text-[15px] text-muted-foreground">The app looks for patterns in your own sleep, stress and training. The first signs can show up about three weeks after you connect.</p>{canConnect() ? <Button asChild><a href="#tracker">Connect your tracker</a></Button> : <Button asChild variant="secondary"><a href="#tracker">See what comes next</a></Button>}</Card>
        : !mine.length && <Learning n={n} />}
      {now.length > 0 && <><h2 className={head}>This week</h2>{now.map((i) => <Item key={i.id} i={i} isNew={isNew(i)} />)}</>}
      {mine.length > 0 && <><h2 className={cn(head, "flex items-center gap-1.5")}>Your patterns<Tip id="sure" /></h2>{mine.map((i) => <Item key={i.id} i={i} isNew={isNew(i)} />)}{!mine.some(isNew) && !now.length && <Quiet className="px-1.5">Nothing new this week. {mine.length === 1 ? "This pattern still holds." : "These patterns still hold."}</Quiet>}</>}
      {old.length > 0 && <Card className="py-2"><details><summary className="min-h-11 cursor-pointer content-center font-semibold">Earlier</summary><ul className="pb-2">{old.map((i) => <li key={i.id} className="border-t"><a href={"#insight-" + i.id} className="flex min-h-14 items-center gap-3 py-2"><span className="min-w-0 grow"><span className="block leading-snug">{i.title}</span><span className="block text-sm text-muted-foreground">{i.gone ? `No longer seen since ${dayMonth(parseDay(i.gone))}` : i.fb === "no" ? "You marked this as not useful" : when(i.made)}</span></span><ChevronRight aria-hidden className="size-4.5 shrink-0 text-muted-foreground" /></a></li>)}</ul></details></Card>}
    </Page>
  )
}

export const pending: { want: string } = { want: "" }          // a change an insight hands to the plan builder
export function InsightPage({ id }: { id: number }) {
  const s = useStore(), i = s.insights.find((x) => x.id === id)
  if (!i) return <Page title="Insight not found" back={["insights", "Insights"]}><span /></Page>
  const hi = Math.max(...i.bars.map((b) => b.value)), w = changeWeek(), n = planWeek(DOW <= 3 ? 0 : 1), whole = i.kind === "plan_fit", canChange = i.change && s.plan && n >= 0 && n < s.plan.weeks.length
  const dec = i.bars.some((b) => !Number.isInteger(b.value)) ? (i.unit === "m" ? 2 : 1) : 0
  const val = (v: number) => (i.unit === "h" ? hm(v) : `${v.toFixed(dec)}${i.unit ? " " + i.unit : ""}`)
  return (
    <Page title={i.title} sub={<From />} back={["insights", "Insights"]}>
      <Card><p>{i.text}</p>{i.bars.map((b, k) => <div key={k} className="grid gap-1.5"><div className="flex items-baseline justify-between gap-3 text-[15px]"><span>{b.label}</span><span className="text-xl font-semibold whitespace-nowrap">{val(b.value)}</span></div><div className="h-5.5 overflow-hidden rounded-lg bg-background"><div className="h-full rounded-lg" style={{ width: `${clamp((b.value / hi) * 92, 2, 100)}%`, background: i.area === "Health" ? "var(--rest)" : "var(--move)", opacity: k ? 0.45 : 1 }} /></div>{b.n && <span className="text-[13px] text-muted-foreground">{b.n}</span>}</div>)}</Card>
      {i.gone && <p className="rounded-2xl bg-secondary px-4 py-3 text-[15px] text-secondary-foreground">The app no longer sees this in your data since {dayMonth(parseDay(i.gone))}. That can happen when your habits change, or when it was chance.</p>}
      {!i.gone && <Card className="gap-2"><div className="flex items-center gap-1.5"><Sure i={i} />{!i.live && <Tip id="sure" />}</div><p className="text-[15px] text-muted-foreground">Based on {i.based}. {i.why}</p>
        {i.kind.startsWith("ai_") && <p className="text-[15px] text-muted-foreground">The AI spotted this one. The app then checked it on weeks the AI had not seen, and it held there too.</p>}
        {!i.live && i.first && <Quiet>First seen {dayMonth(parseDay(i.first))}{i.checked && i.checked !== i.first ? `, last checked ${dayMonth(parseDay(i.checked))}` : ""}.</Quiet>}</Card>}
      {!i.gone && <Card><div><H2>Something to try</H2><p className="mt-1.5 text-[15px] text-muted-foreground">{i.tip}{i.care && ` ${i.care}`}</p></div>
        {canChange && <><p className="text-[15px]">Suggested change to your plan {whole ? "from" : "for the week of"} {dayMonth(w)}: {i.change[0].toLowerCase() + i.change.slice(1)}</p><Button onClick={() => { pending.want = whole ? `From Monday ${dayMonth(w)} on: ${i.change} Leave earlier weeks as they are.` : `For the week starting Monday ${dayMonth(w)} only: ${i.change} Keep every other week as it is.`; location.hash = "build" }}>Draft this change</Button><Quiet>Nothing changes until you approve the draft.</Quiet></>}
        {own(i) ? <Quiet>Your drinks and nicotine are never sent to the AI coach.</Quiet> : <Button variant={canChange ? "secondary" : "default"} onClick={() => { location.hash = "coach"; askCoach(`Tell me more about this: ${i.title}. What should I do?`, i) }}>Ask the coach about this</Button>}</Card>}
      <div className="grid grid-cols-2 gap-3" role="group" aria-label="Was this useful?">{([["yes", "Useful"], ["no", "Not useful"]] as const).map(([k, t]) => <Button key={k} variant={i.fb === k ? "default" : "secondary"} aria-pressed={i.fb === k} onClick={() => feedback(i.id, i.fb === k ? null : k)}>{t}</Button>)}</div>
      <Quiet className="px-1.5">{i.fb === "no" ? "Thanks. The app will hold this kind of insight back for a while. " : ""}Based on your tracker data. Not medical advice.</Quiet>
    </Page>
  )
}
