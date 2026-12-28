import * as React from "react"
import { createRoot } from "react-dom/client"
import { Activity, CalendarDays, House, MessageSquare, Target } from "lucide-react"
import "./index.css"
import { load, onHeard, refresh, save, useStore } from "@/lib/store"
import { APP, call, personal, useMe, who } from "@/lib/account"
import { TODAY, cn, key } from "@/lib/utils"
import { Note } from "@/components/head"
import { VERSION, fresh, heard, readNote, useStale } from "@/lib/news"
import { Sheet } from "@/components/ui/drawer"
import { Button } from "@/components/ui/button"
import { STATS, StatPage, Today, TodayEdit } from "@/screens/today"
import { HealthPage } from "@/screens/health"
import { ReadyPage } from "@/screens/ready"
import { Workout, Workouts } from "@/screens/workouts"
import { Add, NewsOff, Profile, SettingsPage, TrackerPage } from "@/screens/settings"
import { Setup, WaitOff } from "@/screens/setup"
import { Weight } from "@/screens/weight"
import { Goals, GoalsEdit } from "@/screens/goals"
import { Coach, InsightPage, Insights, talk } from "@/screens/coach"
import { Build, Plan, job } from "@/screens/plan"

const TABS = [["today", "Today", House, /^(today|stat|profile|set|add|tracker)/], ["workouts", "Workouts", Activity, /^workout/], ["goals", "Goals", Target, /^(goals|weight)/], ["coach", "Coach", MessageSquare, /^(coach|insight)/], ["plan", "Plan", CalendarDays, /^(plan|build)/]] as const
const route = () => { const h = location.hash.slice(1); return TABS.some((t) => t[3].test(h)) ? h : "today" }
function screen(r: string) {
  const [a, b] = r.split("-")
  if (r === "stat-health") return <HealthPage />
  if (r === "stat-ready") return <ReadyPage />
  if (a === "stat" && STATS[b]) return <StatPage key={b} id={b} />
  if (a === "workout") return <Workout key={b} id={+b} />
  if (a === "insight") return <InsightPage key={b} id={+b} />
  if (r === "goals-edit") return <GoalsEdit />
  if (r === "today-edit") return <TodayEdit back={["today", "Today"]} />
  if (!personal && a === "set") return <SettingsPage key={b} id={b} />
  if (!personal && r === "profile") return <Profile />
  if (!personal && r === "weight") return <Weight />
  if (!personal && r === "tracker") return <TrackerPage />
  if (!personal && r === "add" && who()?.owner) return <Add />
  return ({ workouts: <Workouts />, goals: <Goals />, coach: <Coach />, insights: <Insights />, plan: <Plan />, build: <Build /> } as Record<string, React.ReactElement>)[a] ?? <Today />
}
const at: Record<string, number> = {}                              // scroll position of each screen, for going back
function App() {
  const s = useStore(), [r, setR] = React.useState(route), last = React.useRef(r), stale = useStale(), old = React.useRef(false); old.current = stale
  React.useEffect(() => {
    const go = () => setR(route()), pos = () => { at[last.current] = scrollY }
    const wake = () => { if (!document.hidden && !talk.busy && !job.busy && who()?.step !== "about" && !document.activeElement?.matches("input,textarea") && (key(new Date()) !== key(TODAY) || (s.server && Date.now() - began > 36e5) || old.current)) location.reload() }
    const look = () => { if (!document.hidden && !talk.busy && !job.busy) refresh() }, every = setInterval(look, 3e5)
    if (s.server && !personal && !s.news) save("news", VERSION)              // a new member has read everything
    look(); document.addEventListener("visibilitychange", look)
    addEventListener("hashchange", go); addEventListener("scroll", pos, { passive: true }); document.addEventListener("visibilitychange", wake)
    return () => { clearInterval(every); document.removeEventListener("visibilitychange", look); removeEventListener("hashchange", go); removeEventListener("scroll", pos); document.removeEventListener("visibilitychange", wake) }
  }, [])
  React.useEffect(() => count(r), [r])
  React.useLayoutEffect(() => { if (last.current !== r) { const deeper = r.includes("-") || r === "build"; last.current = r; scrollTo(0, deeper ? 0 : at[r] ?? 0) } }, [r])
  const sync = s.server && !personal ? "" : s.server ? (s.status.error || (/history/.test(s.status.state) ? "Still " + s.status.state + "." : s.synced ? "" : "Waiting for the first sync. Reload in a minute.")) : ""
  const time = s.synced ? new Date(s.synced * 1000).toLocaleString("en-GB", { ...(key(new Date(s.synced * 1000)) === key(TODAY) ? {} : { day: "numeric", month: "short" }), hour: "2-digit", minute: "2-digit" }) : ""
  return (
    <div className="mx-auto max-w-[600px] px-4 pt-[calc(20px+env(safe-area-inset-top))] pb-[calc(110px+env(safe-area-inset-bottom))]">
      {!personal && <Updated />}
      <Note.Provider value={sync}>{screen(r)}</Note.Provider>
      {!s.server && <p className="px-1.5 pt-4 text-center text-sm text-muted-foreground">Preview with sample data</p>}
      {personal && time && r === "today" && <p className="px-1.5 pt-4 text-sm text-muted-foreground">Updated {time}</p>}
      {stale && !s.note && <div role="status" className="fixed inset-x-4 bottom-[calc(96px+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-[560px] items-center gap-3 rounded-2xl bg-foreground py-2 pr-2 pl-4 text-background"><span className="grow">PanaFit was updated.</span><button type="button" className="min-h-11 rounded-xl bg-background px-4 font-semibold text-foreground" onClick={() => location.reload()}>Reload</button></div>}
      {s.note && <p role="alert" className="fixed inset-x-4 bottom-[calc(96px+env(safe-area-inset-bottom))] z-30 mx-auto max-w-[560px] rounded-2xl bg-foreground px-4 py-3 text-background">{s.note}</p>}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 mx-auto grid max-w-[600px] grid-cols-5 rounded-t-3xl border-t bg-card px-2 pt-2 pb-[calc(10px+env(safe-area-inset-bottom))]">
        {TABS.map(([h, t, I, re]) => { const on = re.test(r); return <a key={h} href={"#" + h} aria-current={on ? "page" : undefined} className={cn("grid min-h-14 content-center justify-items-center gap-1 rounded-2xl text-[13px]", on ? "font-semibold text-link" : "font-medium text-muted-foreground")}><I aria-hidden size={24} strokeWidth={1.9} />{t}</a> })}
      </nav>
    </div>
  )
}
onHeard(heard)
// which screens are opened, as plain numbers for everybody together. The server adds them up without a name
const opened: Record<string, number> = {}
const SAME: Record<string, string> = { "goals-edit": "goals", "today-edit": "settings", profile: "settings", tracker: "settings", add: "settings", "set-news": "news", "stat-water": "habits", "stat-caffeine": "habits", "stat-alcohol": "habits", "stat-nicotine": "habits", "stat-kcal": "calories", "stat-calories": "calories", "stat-battery": "battery" }
const count = (r: string) => { const k = SAME[r] ?? (r.startsWith("set-") ? "settings" : r.replace(/^stat-/, "").replace(/-\d+$/, "")); opened[k] = (opened[k] ?? 0) + 1 }
const hand = () => { if (personal || !window.FIT_SERVER || !Object.keys(opened).length || !who()?.health) return; const screens = { ...opened }; Object.keys(opened).forEach((k) => delete opened[k]); fetch("/api/used", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ screens }) }).catch(() => {}) }
document.addEventListener("visibilitychange", () => document.hidden && hand()); setInterval(hand, 6e4)
// a fault in the app goes to the owner's debug log: what kind and where, never what was on the screen
let told = 0
const fault = (e: any, where = "") => { if (personal || !window.FIT_SERVER || told++ > 4) return; const lines = String(e?.stack ?? "").split("\n").filter((x) => /:\d+:\d+/.test(x)).slice(0, 4).map((x) => x.trim().replace(/https?:\/\/[^/\s]+/g, "")).join(" "); fetch("/api/oops", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ what: `${e?.name ?? "Error"}: ${e?.message ?? e}`.slice(0, 300), where: (lines || where).slice(0, 400), screen: route().replace(/-?\d+/g, ""), version: VERSION }) }).catch(() => {}) }
addEventListener("error", (e) => fault(e.error ?? e.message, `line ${e.lineno}:${e.colno}`)); addEventListener("unhandledrejection", (e) => fault(e.reason))
const began = Date.now(), root = createRoot(document.getElementById("root")!, { onUncaughtError: (e) => fault(e) })
// the preview reloads when a new version arrives: keep what was typed
const hot = window.claude?.hot, back = (d: any) => { talk.draft = d?.ask ?? ""; job.want = d?.want ?? "" }
hot?.snapshot?.(() => ({ ask: talk.draft, want: job.want }))
if (hot?.ready) hot.ready(back); else back(hot?.data)
/** After an update: once, what is new. */
function Updated() {
  const [list, setList] = React.useState(fresh), close = () => { readNote(); setList([]) }
  return <Sheet open={list.length > 0} onClose={close} title="PanaFit was updated"><div className="grid gap-4">{list.map((v) => <section key={v.version} className="grid gap-2 rounded-3xl bg-card p-4.5"><div className="flex items-baseline justify-between gap-3"><h2 className="text-lg font-semibold">{v.title}</h2><span className="shrink-0 text-sm text-muted-foreground">{v.version}</span></div><ul className="grid list-disc gap-1.5 pl-5">{v.new.map((x) => <li key={x}>{x}</li>)}</ul></section>)}<Button onClick={close}>Got it</Button><p className="text-center text-[15px] text-muted-foreground">You find this again in your profile, under What's new.</p></div></Sheet>
}
/** The app opens only once the data in memory belongs to the person who is signed in. */
function Gate() {
  const m = useMe(), s = useStore(), [bad, setBad] = React.useState(false), wait = m?.step === "ready" && s.of !== m.email
  React.useEffect(() => { if (wait) load().catch(() => setBad(true)) }, [wait])
  return m?.step !== "ready" ? <Setup /> : wait ? <p className="p-7">{bad ? "Your data could not be loaded. Close the app and open it again." : "Loading your data…"}</p> : <App />
}
const start = async () => { if (personal) { await load(); return <App /> } document.title = APP; const off = /^#news-off-([0-9a-f]{40})$/.exec(location.hash); if (off) return <NewsOff code={off[1]!} />; const list = /^#wait-off-([0-9a-f]{40})$/.exec(location.hash); if (list) return <WaitOff code={list[1]!} />; await call("/api/me"); if (who()?.health) await load(); return <Gate /> }
start().then((x) => root.render(x)).catch(() => root.render(<div className="p-7"><h1 className="text-2xl">Your data could not be loaded</h1><p className="mt-2">Check your connection, {personal ? "and sign in again if Cloudflare asks." : "then try again."}</p><button type="button" onClick={() => location.reload()} className="mt-4 min-h-12 rounded-full bg-primary px-5 font-semibold text-white">Try again</button></div>))
