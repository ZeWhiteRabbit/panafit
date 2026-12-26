import * as React from "react"
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react"
import { Card, Done, H2, Page, Quiet, Row } from "@/components/kit"
import { Tip } from "@/components/ui/tip"
import { SportPicker } from "@/components/sport-picker"
import { Button } from "@/components/ui/button"
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/field"
import { Sheet } from "@/components/ui/drawer"
import { get, planWeek, readiness, samplePlan, save, saveAll, useStore, week, type Plan as P, type PlanDay, type Session } from "@/lib/store"
import { personal, useMe } from "@/lib/account"
import { LEVELS, PLAN_SPORTS, draftPlan, errorText } from "@/lib/ai"
import { DOW, TODAY, addDays, clamp, cn, dayMonth, dur, key, monday, parseDay, weekday } from "@/lib/utils"
import { pending } from "./coach"

/** The Sunday look at the plan. One small change at most, and it only happens after a yes. */
function Check({ done }: { done: (m: string) => void }) {
  const s = useStore(), p = s.plan, k = !p || personal ? null : s.server ? s.planCheck : samplePlan(p); if (!k || !p || k.start !== p.start || s.planAnswer === k.made) return null
  const n = Math.round((parseDay(k.week).getTime() - parseDay(p.start).getTime()) / 6048e5), at = (i: number) => addDays(parseDay(k.week), i), c = k.change
  if (!p.weeks[n] || at(6) < TODAY) return null
  if (!c) return <Quiet className="px-1.5">Checked on {dayMonth(parseDay(k.made))}: your plan still fits.</Quiet>
  const list = p.weeks[n].sessions, old = list.find((x) => x.day === c.day && x.title === c.old.title && x.minutes === c.old.minutes)
  if (!old || at(c.day) < TODAY || (c.new && (at(c.new.day) < TODAY || list.some((x) => x !== old && x.day === c.new!.day)))) return null      // the plan changed since, or the day has passed
  const use = () => { saveAll({ planPrev: p, planAnswer: k.made, plan: { ...p, weeks: p.weeks.map((w, i) => (i !== n ? w : { ...w, sessions: [...w.sessions.filter((x) => x !== old), ...(c.new ? [c.new] : [])].sort((a, b) => a.day - b.day) })) } }); done("Your plan is changed.") }
  return (
    <section aria-label="Suggested change" className="grid gap-3 rounded-3xl bg-secondary px-5 py-4.5 text-secondary-foreground">
      <div><p className="text-sm">Suggestion for the week of {dayMonth(parseDay(k.week))}</p><H2 className="mt-1">{c.text}</H2><p className="mt-1 text-[15px]">{c.why}</p></div>
      {c.new && c.new.minutes + c.new.level !== old.minutes + old.level && <ol className="grid list-decimal gap-1 pl-5 text-[15px] wrap-anywhere">{c.new.steps.map((x, i) => <li key={i}>{x}</li>)}</ol>}
      <div className="grid grid-cols-2 gap-3"><Button onClick={use}>Change it</Button><Button variant="secondary" className="bg-card" onClick={() => { save("planAnswer", k.made); done("Your plan stays as it is.") }}>No, thanks</Button></div>
    </section>
  )
}
const sub = (s: Session) => (s.minutes ? `${dur(s.minutes)}, ${s.level}` : s.steps[0])
export function Plan() {
  const s = useStore(), p = s.plan, [w, setW] = React.useState(() => (p ? Math.max(0, -planWeek(0)) : 0)), [open, setOpen] = React.useState<number | null>(null), [form, setForm] = React.useState<{ day: number; s: Session | null } | null>(null), [msg, setMsg] = React.useState("")
  const days = week(w), n = planWeek(w), inside = !!p && n >= 0 && n < p.weeks.length, list = days.filter((d) => d.session), rest = days.filter((d) => !d.session)
  // your own mark always wins over the automatic one
  const mark = (d: PlanDay) => save("done", { ...s.done, [key(d.date)]: d.done ? 0 : 1 })
  const o = open == null ? null : days[open]
  const at = planWeek(0), these = week(0).filter((d) => d.session), did = these.filter((d) => d.done).length
  const now = !p ? { value: these.length ? `${did} of ${these.length} done` : "Starts next week", part: these.length ? did / these.length : null } : at < 0 ? { value: `Starts ${dayMonth(parseDay(p.start))}`, part: null } : at >= p.weeks.length ? { value: "Finished", part: 1 } : { value: `Week ${at + 1} of ${p.weeks.length}`, part: (at + 1) / p.weeks.length }
  const focus = !p ? "A simple mix of your sports, until you build your own." : inside && p.weeks[n].focus ? p.weeks[n].focus.replace(/[.\s]*$/, ".") : ""
  const store = (sessions: Session[]) => save("plan", { ...p!, weeks: p!.weeks.map((x, i) => (i === n ? { ...x, sessions: [...sessions].sort((a, b) => a.day - b.day) } : x)) })
  function put(old: Session | null, next: Session) {
    const all = p!.weeks[n].sessions, hit = all.find((x) => x.day === next.day && x !== old)
    if (hit && !old) return "That day already has a session. Pick another day."
    store([...all.filter((x) => x !== old && x !== hit), next, ...(hit ? [{ ...hit, day: old!.day }] : [])])
    setMsg(hit ? "Saved. The two sessions swapped days." : "Saved."); setForm(null); setOpen(null); return ""
  }
  return (
    <Page title="Plan" head={{ tone: "app", name: p ? p.name : "Starter plan", icon: CalendarDays, ...now }}>
      {s.draft && <a href="#build" className="rounded-3xl bg-secondary px-5 py-4.5 font-semibold text-secondary-foreground">Your draft “{s.draft.name}” is waiting for review</a>}
      <Check done={setMsg} />
      <Card className="gap-1 p-3">
        <div className="flex items-center justify-between"><Button variant="ghost" size="icon" aria-label="Previous week" onClick={() => setW(w - 1)}><ChevronLeft /></Button><button type="button" onClick={() => setW(0)} className="min-h-11 px-3 text-[15px] font-semibold">{w ? `${dayMonth(monday(w))} to ${dayMonth(addDays(monday(w), 6))}` : "This week"}</button><Button variant="ghost" size="icon" aria-label="Next week" onClick={() => setW(w + 1)}><ChevronRight /></Button></div>
        <div className="grid grid-cols-7 gap-1">{days.map((d) => { const now = !w && d.i === DOW, dn = d.done; return <div key={d.i} className={cn("grid justify-items-center gap-1.5 rounded-2xl py-2", now && "bg-primary text-white")}><span className="text-[13px]">{"MTWTFSS"[d.i]}</span><span className="text-[17px] font-semibold">{d.date.getDate()}</span><span className={cn("size-2 rounded-full", d.session && (now ? "bg-white" : dn ? "bg-primary" : "bg-input/60"))} /></div> })}</div>
      </Card>
      {list.map((d) => { const now = !w && d.i === DOW, dn = d.done, x = d.session!; return (
        <div key={d.i} className="relative"><Row sport={x.sport} over={now ? "Today" : weekday(d.date)} title={x.title} sub={d.act ? `${dur(d.act.min)} done${key(d.act.date) === key(d.date) ? "" : " on " + weekday(d.act.date)}, ${x.minutes} planned` : sub(x)} className={cn(now && "bg-secondary")} right={dn ? <Done /> : now && !d.eased ? <Button size="sm" className="relative z-10" onClick={() => mark(d)}>Done</Button> : null} /><button type="button" className="absolute inset-0 rounded-3xl" aria-label={`Open ${x.title}, ${weekday(d.date)}`} onClick={() => setOpen(d.i)} /></div>) })}
      {!list.length && <Card><p>{p ? "No sessions this week." : w < 0 ? "Nothing was planned yet." : w ? "Nothing planned." : "Nothing left this week. Your starter plan goes on next Monday."}</p></Card>}
      {focus && <Quiet className="px-1.5">{p ? "Focus: " + focus[0].toLowerCase() + focus.slice(1) : focus}</Quiet>}
      {list.length > 0 && rest.length > 0 && <Quiet className="px-1.5">{list.some((d) => d.done) ? `${list.filter((d) => d.done).length} of ${list.length} done. ` : ""}Rest: {rest.map((d) => weekday(d.date)).join(", ")}</Quiet>}
      <p role="status" className="px-1.5 text-[15px] empty:hidden">{msg}</p>
      <div className="grid grid-cols-2 gap-3">{inside && <Button variant="secondary" onClick={() => { setMsg(""); setForm({ day: Math.max(0, [0, 1, 2, 3, 4, 5, 6].findIndex((i) => !p!.weeks[n].sessions.some((x) => x.day === i))), s: null }) }} disabled={p!.weeks[n].sessions.length > 6}>Add session</Button>}<Button asChild className={inside ? "" : "col-span-2"}><a href="#build">{p ? "Change with AI" : "Build your own plan"}</a></Button></div>
      {s.planPrev && <Button variant="ghost" onClick={() => { const old = p; save("plan", s.planPrev); save("planPrev", old); setW(0); setMsg("Previous plan restored.") }}>Restore previous plan</Button>}
      <Sheet open={!!o?.session} onClose={() => setOpen(null)} title={o?.session?.title ?? ""}>
        {o?.session && <div className="grid gap-4"><p className="text-muted-foreground">{weekday(o.date)} {dayMonth(o.date)}{o.session.minutes ? `, ${o.session.sport.toLowerCase()}, ${sub(o.session)}` : ""}</p>
          {o.eased && <p className="rounded-2xl bg-secondary px-4 py-3 text-[15px] text-secondary-foreground">Changed from {o.eased} because your readiness is {readiness().score}.<Tip id="readiness" className="-my-3 -mr-3 -ml-2" /></p>}
          {o.act && <a href={"#workout-" + o.act.id} className="grid gap-0.5 rounded-2xl bg-good-tint px-4 py-3 text-good-foreground"><span className="font-semibold">Ticked off by your tracker</span><span className="text-[15px] wrap-anywhere">{o.act.title}, {weekday(o.act.date)}, {dur(o.act.min)}{o.act.km ? `, ${o.act.km} km` : ""}</span></a>}
          <ol className="grid gap-2.5">{o.session.steps.map((x, i) => <li key={i} className="flex gap-3 rounded-2xl bg-card px-4 py-3"><span className="font-semibold text-link">{i + 1}</span><span className="wrap-anywhere">{x}</span></li>)}</ol>
          <Button variant={o.act ? "secondary" : "default"} onClick={() => { mark(o); setOpen(null) }}>{o.done ? (o.act ? "That was something else" : "Mark as not done") : "Mark as done"}</Button>
          {inside && <Button variant="secondary" onClick={() => { setForm({ day: o.i, s: o.original }); setOpen(null) }}>Edit session</Button>}</div>}
      </Sheet>
      <Sheet open={!!form} onClose={() => setForm(null)} title={form?.s ? "Edit session" : "Add a session"}>{form && <Editor day={form.day} s={form.s} put={put} remove={() => { store(p!.weeks[n].sessions.filter((x) => x !== form.s)); setForm(null); setMsg("Session removed.") }} />}</Sheet>
    </Page>
  )
}
function Editor({ day, s, put, remove }: { day: number; s: Session | null; put: (o: Session | null, n: Session) => string; remove: () => void }) {
  const [v, setV] = React.useState({ day, sport: s?.sport ?? get().sports[0], title: s?.title ?? "", minutes: String(s?.minutes ?? 30), level: s?.level ?? "easy", steps: s?.steps.join("\n") ?? "" }), [err, setErr] = React.useState("")
  const mine = PLAN_SPORTS.filter((x) => x === s?.sport || get().sports.includes(x))
  const on = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: k === "day" ? +e.target.value : e.target.value })
  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); setErr(put(s, { day: v.day, sport: v.sport, title: v.title.trim() || "Session", minutes: Math.round(clamp(+v.minutes || 30, 5, 360)), level: v.level, steps: v.steps.split("\n").map((x) => x.trim().slice(0, 200)).filter(Boolean).slice(0, 12) })) }}>
      <Field label="Name"><Input id="e-title" required maxLength={80} value={v.title} onChange={on("title")} /></Field>
      <div className="grid grid-cols-2 gap-4"><Field label="Day"><NativeSelect id="e-day" value={v.day} onChange={on("day")}>{[0, 1, 2, 3, 4, 5, 6].map((i) => <option key={i} value={i}>{weekday(addDays(monday(), i))}</option>)}</NativeSelect></Field><Field label="Sport"><NativeSelect id="e-sport" value={v.sport} onChange={on("sport")}><optgroup label="Your sports">{mine.map((x) => <option key={x}>{x}</option>)}</optgroup><optgroup label="All sports">{PLAN_SPORTS.filter((x) => !mine.includes(x)).map((x) => <option key={x}>{x}</option>)}</optgroup></NativeSelect></Field>
        <Field label="Minutes"><Input id="e-min" type="number" inputMode="numeric" min={5} max={360} required value={v.minutes} onChange={on("minutes")} /></Field><Field label="Effort"><NativeSelect id="e-level" value={v.level} onChange={on("level")}>{LEVELS.map((x) => <option key={x}>{x}</option>)}</NativeSelect></Field></div>
      <Field label="Steps, one per line"><Textarea id="e-steps" value={v.steps} onChange={on("steps")} /></Field>
      {err && <p role="alert">{err}</p>}
      <Button type="submit">Save</Button>{s && <Button variant="ghost" onClick={remove}>Remove session</Button>}
    </form>
  )
}

// kept outside the screen, so a draft keeps being written while you look at another tab
export const job = { busy: false, since: 0, error: "", want: "", weeks: "4", limit: "", start: DOW > 2 ? "1" : "0" }
const subs = new Set<() => void>(), ping = () => subs.forEach((f) => f())
async function run(base: P | null) {
  if (job.busy) return
  if (!job.want.trim()) { job.error = base ? "Write what you want changed first." : "Describe what you want first."; return ping() }
  Object.assign(job, { busy: true, since: Date.now(), error: "" }); ping()
  try { const d = await draftPlan({ want: job.want.trim(), weeks: +job.weeks, days: get().days, limit: +job.limit, startWeek: +job.start }, base); job.want = ""; save("draft", d) } catch (e) { job.error = errorText(e) }
  job.busy = false; ping()
}
export function Build() {
  const s = useStore(), [, tick] = React.useReducer((x: number) => x + 1, 0), [fresh, setFresh] = React.useState(false), me = useMe(), d = s.draft, base = d ?? (fresh ? null : s.plan)
  React.useEffect(() => { subs.add(tick); const t = setInterval(() => job.busy && tick(), 1000); return () => { subs.delete(tick); clearInterval(t) } }, [])
  if (!job.limit) job.limit = String(!personal && [30, 45, 60, 90].includes(s.limit) ? s.limit : 60)
  React.useEffect(() => { if (pending.want) { job.want = pending.want; pending.want = ""; run(get().draft ?? get().plan) } }, [])
  React.useEffect(() => { if (d) scrollTo(0, 0) }, [d])
  const bind = (k: "want" | "weeks" | "limit" | "start") => ({ value: job[k], onChange: (e: { target: { value: string } }) => { job[k] = e.target.value; tick() } })
  const wait = job.busy ? `Writing your draft, ${Math.round((Date.now() - job.since) / 1000)} s…` : ""
  const use = () => { save("planPrev", s.plan); save("plan", d); save("draft", null); location.hash = "plan" }
  return (
    <Page back={["plan", "Plan"]} title={d ? `Draft: ${d.name}` : base ? "Change your plan" : "Build a plan"} sub={d ? undefined : "An AI (Claude) writes a draft from your request and your last 8 weeks. You approve it."}>
      {d && <><Card><p>{d.summary}</p><div className="grid grid-cols-2 gap-3"><Button onClick={use}>Use this plan</Button><Button variant="secondary" onClick={() => save("draft", null)}>Discard</Button></div></Card>
        {d.weeks.map((q, i) => <React.Fragment key={i}><div className="px-1.5 pt-2"><H2>Week {i + 1}, from {dayMonth(addDays(parseDay(d.start), i * 7))}</H2><Quiet>{q.focus.replace(/\.?$/, ".")} {dur(q.sessions.reduce((t, x) => t + x.minutes, 0))} in total.</Quiet></div>
          {q.sessions.map((x) => <details key={x.day} className="rounded-3xl bg-card"><summary className="cursor-pointer list-none rounded-3xl [&::-webkit-details-marker]:hidden"><Row sport={x.sport} over={weekday(addDays(monday(), x.day))} title={x.title} sub={sub(x)} right={<ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground [details[open]_&]:rotate-90" />} /></summary><ul className="grid list-disc gap-1 pr-5 pb-4.5 pl-10 text-[15px] wrap-anywhere">{x.steps.map((y, k) => <li key={k}>{y}</li>)}</ul></details>)}</React.Fragment>)}</>}
      <Card>
        <Field label={base ? "What should change?" : "What do you want?"}><Textarea id="want" maxLength={1500} placeholder={base ? "For example: move the long hike to Sunday, and no running" : "For example: swim 2 km without stopping by March, and keep one weekend hike"} {...bind("want")} /></Field>
        {!base && <><div className="grid grid-cols-2 gap-3.5">
          <Field label="Length"><NativeSelect id="weeks" {...bind("weeks")}>{[1, 2, 4, 6, 8].map((n) => <option key={n} value={n}>{n} week{n > 1 ? "s" : ""}</option>)}</NativeSelect></Field>
          <Field label="Days a week"><NativeSelect id="days" value={s.days} onChange={(e) => save("days", +e.target.value)}>{[3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} days</option>)}</NativeSelect></Field>
          <Field label="Weekday limit"><NativeSelect id="limit" {...bind("limit")}>{[30, 45, 60, 90].map((n) => <option key={n} value={n}>{n} min</option>)}</NativeSelect></Field>
          <Field label="Start"><NativeSelect id="start" {...bind("start")}><option value="0">This week</option><option value="1">Next Monday</option></NativeSelect></Field></div>
          <div className="grid gap-2 [--tile:var(--background)]"><span className="text-[15px] font-semibold">Sports</span><SportPicker value={s.sports} onChange={(v) => save("sports", v)} /></div></>}
        <Button disabled={job.busy || (!personal && !me?.ai)} onClick={() => run(base)}>{base ? (d ? "Change this draft" : "Write the change") : "Write my draft"}</Button>
        {!personal && !me?.ai && <Quiet>This needs AI coaching, which is off. <a href="#set-coach" className="font-semibold text-link">Turn it on in the settings</a></Quiet>}
        <p role="status" className="text-[15px] empty:hidden">{wait || job.error}</p>
      </Card>
      {!d && s.plan && <Button variant="ghost" onClick={() => setFresh(!fresh)}>{fresh ? "Change the current plan instead" : "Start a new plan instead"}</Button>}
      <Quiet className="px-1.5">{s.plan ? "Your current plan stays until you accept the new one. " : ""}Training guidance only, not medical advice. If you have an injury or a health condition, check with a doctor first.</Quiet>
    </Page>
  )
}
