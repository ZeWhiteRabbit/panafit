import * as React from "react"
import { createRoot } from "react-dom/client"
import { Activity, ArrowDown, ArrowUp, ChartColumn, Check, ChevronRight, CircleAlert, Copy, Download, House, KeyRound, Lock, LogOut, Mail, PauseCircle, Pencil, PlayCircle, ScrollText, Search, Server, ShieldOff, Sparkles, Ticket, Trash2, Users, type LucideIcon } from "lucide-react"
import "./index.css"
import { Card, H2, Quiet } from "@/components/kit"
import { Switch } from "@/components/arrange"
import { Button } from "@/components/ui/button"
import { Field, Input, NativeSelect } from "@/components/ui/field"
import { Sheet } from "@/components/ui/drawer"
import { cn, num } from "@/lib/utils"
import { SOURCE } from "@/lib/links"
import { example, pretend } from "./admin-example"
import { Letters, writeTo } from "./letters"
import { StatsPage } from "./stats"
import admins from "@/lib/admin-versions.json"

/** The owner's page. It is a separate app: members never load it, and it never receives health data. */
export type Member = { id: string; email: string; name: string | null; username: string | null; joined: number; seen: number | null; step: string; paused: boolean; owner: boolean; two?: boolean; ai: number; policy: boolean; email_ok: boolean; news?: boolean; tag: string; here: number; asked: number | null; code: string; alias: string }
export type Code = { code: string; alias: string; used: number; on: boolean; made: number }
type Price = [number, number] | null
export type Model = { id: string; name: string; line: string; price: Price }
const ADMINS = admins as Version[], ADMIN = ADMINS[0].version
export type Version = { version: string; date: string; title: string; new: string[]; owner?: string[] }
export type View = {
  now: number; url: string; places: [number, number]; members: Member[]; codes: Code[]; settings: { join_off: boolean; ai_off: boolean; ai_told?: boolean; logins?: { id: string; name: string; keys: boolean; on: boolean; n: number; max: number }[]; notice: string; debug: boolean; mail: boolean; guests: number }
  door?: "open" | "full" | "off" | "code"; waiting?: { email: string; at: number; until: number | null }[]
  guests: { by: string; made: number; until: number; used: boolean; who: string }[]
  letters: { at: number; kind: string; subject: string; sent: number; failed: number }[]; readers: { note: number; news: number }; mailed?: { sent: number; failed: number }
  mail: { from: string; bad: { at: number; why: string } | null }
  ai: { key: boolean; from: "page" | "secret" | ""; last: string; models: { coach: string; rest: string }; prices: Record<string, Price>; each: number; all: number; days: number[] }
  system: { version: string; admin: string; started: number; steps: [number, number]; data: number; place: string; errors: { at: number; what: string }[] }
  restore: { from: number; undo: number | null }; releases: { at: number; version: string; was: string | null; admin: string | null }[]; versions: Version[]; admins: Version[]; log: { at: number; what: string; who: string }[]
  reset?: string; restarting?: boolean
}
const demo = window.FIT_SERVER == null
class Say extends Error { constructor(m: string, public code = 0) { super(m) } }
export async function call(path: string, body?: object) {
  if (demo) return pretend(path, body)
  let r: Response
  try { r = await fetch(path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined) } catch { throw new Say("No connection to the server.") }
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Say(j.error || "Something went wrong. Try again.", r.status)
  return j
}

// ---- words and numbers
const DAY = 86400
const when = (t: number | null, now: number) => { if (!t) return "never"; const s = now - t; return s < 90 ? "just now" : s < 5400 ? `${Math.round(s / 60)} minutes ago` : s < DAY ? `${Math.round(s / 3600)} hours ago` : s < 2 * DAY ? "yesterday" : s < 14 * DAY ? `${Math.floor(s / DAY)} days ago` : date(t) }
const date = (t: number) => new Date(t * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
const time = (t: number) => new Date(t * 1000).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
const mb = (n: number) => (n > 1e9 ? `${num(Math.round(n / 1e8) / 10)} GB` : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`)
const STEP: Record<string, string> = { policy: "Must confirm the privacy policy", about: "Stopped before their details", consent: "Stopped before consent", goal: "Stopped before a goal", plan: "Stopped before the plan", watch: "Stopped before the tracker", ready: "Finished setup" }
const nameOf = (m: Member) => m.name || (m.username ? "@" + m.username : m.email)

// ---- small parts
const Pill = ({ tone = "quiet", children }: { tone?: "quiet" | "on" | "warn"; children: React.ReactNode }) => <span className={cn("shrink-0 rounded-full px-2.5 text-[13px] leading-6 font-semibold whitespace-nowrap", tone === "on" ? "bg-primary text-white" : tone === "warn" ? "bg-alert text-foreground" : "bg-secondary text-secondary-foreground")}>{children}</span>
const Tile = ({ v, k, href, warn }: { v: React.ReactNode; k: string; href: string; warn?: boolean }) => <a href={"#" + href} className={cn("grid content-start gap-1 rounded-3xl p-4.5", warn ? "bg-alert" : "bg-card")}><span className="text-2xl leading-tight font-semibold">{v}</span><span className="text-[15px] text-muted-foreground">{k}</span></a>
const Row = ({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) => <li className="border-b last:border-0">{onClick ? <button type="button" onClick={onClick} className="flex min-h-16 w-full items-center gap-3 py-2.5 text-left">{children}<ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" /></button> : <div className="flex min-h-14 items-center gap-3 py-2.5">{children}</div>}</li>
const Two = ({ a, b }: { a: React.ReactNode; b?: React.ReactNode }) => <span className="min-w-0 grow"><span className="block leading-snug font-semibold wrap-anywhere">{a}</span>{b && <span className="block text-[15px] leading-snug text-muted-foreground wrap-anywhere">{b}</span>}</span>
const Err = ({ children }: { children?: React.ReactNode }) => <p role="alert" className="text-[15px] font-semibold text-(--heart) empty:hidden">{children}</p>
type Ctx = { v: View; act: (b: object, done?: string) => Promise<View | undefined>; busy: boolean; err: string; clear: () => void; say: (t: string) => void }
const C = React.createContext<Ctx>(null as never), use = () => React.useContext(C)

/** What the owner should look at, most important first. */
function attention(v: View) {
  const out: [string, string, string][] = [], wait = v.members.filter((m) => !m.policy).length
  if (v.system.errors.length) out.push([`${v.system.errors.length} ${v.system.errors.length === 1 ? "error" : "errors"} in the last 7 days`, `Latest: ${v.system.errors[0].what}`, "system"])
  const asked = v.members.filter((m) => m.asked)
  if (asked.length) out.unshift([asked.length === 1 ? `${nameOf(asked[0])} asks for a new password` : `${asked.length} members ask for a new password`, "Be sure it is really them, then send them a reset link.", "members"])
  const idle = v.members.filter((m) => !m.owner && m.seen && v.now - m.seen > 730 * 86400).length
  if (idle) out.push([`${idle} ${idle === 1 ? "account was" : "accounts were"} not used for two years`, "The privacy policy promises to delete them. With emails on, that happens by itself after a warning.", "members"])
  if (v.places[0] >= v.places[1]) out.push(["All accounts are taken", `PanaFit has room for ${v.places[1]}. New people wait until somebody leaves.`, "members"])
  if (!v.members.find((m) => m.owner)?.two) out.push(["Your login has no second step", "Whoever knows your password can open this page. Switch it on in the app: Settings, Password and devices.", "members"])
  if (!v.ai.key) out.push(["The AI coach has no key", "Connect your Anthropic key.", "ai"])
  if (wait) out.push([`${wait} ${wait === 1 ? "member has" : "members have"} not confirmed the new terms and privacy policy`, "The app asks them the next time they open it.", "members"])
  if (v.settings.mail && v.mail.bad) out.push(["The last email was not sent", v.mail.bad.why, "overview"])
  if (v.settings.join_off) out.push(["New accounts are closed", "Codes do not work until you open them again.", "overview"])
  if (v.ai.key && !v.settings.ai_told && v.members.length > 1) out.push(["AI waits for your letter", "Only you can use it until the data protection commissioner was told.", "ai"])
  if (v.settings.ai_off) out.push(["AI is off for everybody", "The coach, plans and Sunday insights wait.", "ai"])
  return out
}

function Overview() {
  const { v, act, busy, err } = use(), list = attention(v), [text, setText] = React.useState(v.settings.notice), today = v.ai.days[v.ai.days.length - 1]
  return (
    <>
      {list.length ? <Card className="gap-1 bg-alert"><H2>Needs your attention</H2><ul>{list.map(([a, b, to]) => <li key={a} className="border-b border-foreground/10 last:border-0"><a href={"#" + to} className="flex min-h-14 items-center gap-3 py-2.5"><CircleAlert aria-hidden className="size-5 shrink-0" /><Two a={a} b={b} /></a></li>)}</ul></Card>
        : <Card className="grid-cols-[auto_1fr] items-center"><span aria-hidden className="grid size-10 place-items-center rounded-full bg-primary text-white"><Check size={20} strokeWidth={2.5} /></span><div><H2>Everything is running</H2><Quiet>No errors in the last 7 days, and AI works.</Quiet></div></Card>}
      <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
        <Tile v={v.members.filter((m) => !m.owner && m.seen && v.now - m.seen < 7 * DAY).length} k="Members here this week" href="stats" />
        <Tile v={<>{num(today)} <span className="text-base font-normal">of {num(v.ai.all)}</span></>} k="AI answers today" href="ai" />
        <Tile v={`${v.places[0]} of ${v.places[1]}`} k="Accounts" href="members" warn={v.places[0] >= v.places[1]} />
        <Tile v={mb(v.system.data)} k="All data" href="system" />
      </div>
      <Card><H2>Switches</H2>
        <div className="flex items-center gap-3"><Two a="New accounts" b={v.settings.join_off ? "Closed. Codes do not work now" : "Open for people with a code"} /><Switch on={!v.settings.join_off} set={(x) => act({ do: "join_off", value: !x }, x ? "New accounts are open" : "New accounts are closed")} label="New accounts" /></div>
        <div className="grid gap-2 border-t pt-3.5"><div className="flex items-center gap-3"><Two a="Emails to members" b={v.settings.mail ? `On, from ${v.mail.from}` : "Off"} /><Switch on={v.settings.mail} set={(x) => !busy && act({ do: "mail", value: x }, x ? "Emails are on. You got a test email" : "Emails are off")} label="Emails to members" /></div>
          <Quiet>{v.settings.mail ? "New members confirm their address with a code. Who forgets their password gets a link by email." : "New members only need a code from you, and you help with forgotten passwords. To switch this on, Cloudflare needs the Workers Paid plan (5 dollars a month) and your domain under Email Sending."}</Quiet><Err>{err}</Err></div>
        <div className="grid gap-3.5 border-t pt-3.5"><h3 className="font-semibold">Other trackers</h3>
          {(v.settings.logins ?? []).map((x) => <div key={x.id} className="flex items-center gap-3"><Two a={x.name} b={(x.on ? "Open for everybody" : x.keys ? "Ready. Try it, then open it" : `Waits for ${x.id.toUpperCase()}_ID and ${x.id.toUpperCase()}_SECRET`) + (x.n ? `. ${x.n}${x.max ? ` of ${x.max}` : ""} connected` : "")} />{(x.keys || x.on) && <Switch on={x.on} set={(on) => !busy && act({ do: "login", id: x.id, value: on }, on ? `${x.name}: open` : "Closed. Those already connected go on")} label={x.name} />}</div>)}
          <Quiet>The beta is only for Garmin, so leave these closed. Members see one of them only after you open it here. Garmin itself waits for its approval.</Quiet></div>
        <form className="grid gap-3 border-t pt-3.5" onSubmit={(e) => { e.preventDefault(); act({ do: "notice", value: text }, text.trim() ? "Members see the message on Today" : "The message is gone") }}><Field label="Message to members"><Input id="notice" maxLength={200} placeholder="For example: closed on Sunday from 20:00 for an update" value={text} onChange={(e) => setText(e.target.value)} /></Field><div className="flex items-center gap-3"><Button type="submit" size="sm" variant="secondary" className="shrink-0" disabled={busy || text.trim() === v.settings.notice}>{text.trim() || !v.settings.notice ? "Show it" : "Remove it"}</Button><Quiet>It stays at the top of Today until you remove it.</Quiet></div></form></Card>
    </>
  )
}

type Col = "name" | "status" | "seen" | "here" | "ai" | "alias" | "joined"
const DONE = (m: Member) => m.step === "ready" || m.step === "policy"
const status = (m: Member, now: number): [string, "quiet" | "on" | "warn"] => (m.asked ? ["New password", "warn"] : m.paused ? ["Paused", "warn"] : !DONE(m) ? ["In setup", "quiet"] : now - (m.seen ?? 0) < 7 * DAY ? ["Active", "on"] : ["Away", "quiet"])
const FILTERS: [string, string][] = [["", "Everybody"], ["Active", "Active this week"], ["Away", "Away for 7 days or more"], ["In setup", "In setup"], ["Paused", "Paused"], ["New password", "Asked for a new password"]]
const brief = (t: number | null, now: number) => { if (!t) return "Never"; const d = Math.floor((now - t) / DAY); return now - t < 5400 ? "Now" : d < 1 ? `${Math.round((now - t) / 3600)} h ago` : `${d} ${d === 1 ? "day" : "days"} ago` }
function Members() {
  const { v } = use(), [open, setOpen] = React.useState(""), m = v.members.find((x) => x.id === open), [q, setQ] = React.useState(""), [f, setF] = React.useState(""), [code, setCode] = React.useState(""), [by, setBy] = React.useState<[Col, 1 | -1]>(["seen", -1])
  const word = q.trim().toLowerCase().replace(/^@/, ""), codes = [...new Map(v.members.filter((x) => x.code).map((x) => [x.code, x.alias || x.code]))]
  const val = (x: Member): string | number => (by[0] === "name" ? nameOf(x).toLowerCase() : by[0] === "status" ? status(x, v.now)[0] : by[0] === "alias" ? (x.alias || x.code || "~").toLowerCase() : (x[by[0]] as number | null) ?? 0)
  const list = v.members.filter((x) => (!word || [x.name, x.username, x.email].some((t) => t?.toLowerCase().includes(word))) && (!f || status(x, v.now)[0] === f) && (!code || x.code === code)).sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * by[1] })
  const Head = ({ k, children, end }: { k: Col; children: string; end?: boolean }) => <th scope="col" aria-sort={by[0] === k ? (by[1] > 0 ? "ascending" : "descending") : undefined} className={cn("p-0 font-medium", k === "name" && "sticky left-0 z-10 bg-card")}><button type="button" onClick={() => setBy([k, by[0] === k ? (-by[1] as 1 | -1) : ["name", "status", "alias"].includes(k) ? 1 : -1])} className={cn("flex min-h-11 w-full items-center gap-1 px-2 whitespace-nowrap md:px-2.5", end && "justify-end", k === "name" && "pl-4.5", by[0] === k && "font-semibold text-foreground")}>{children}{by[0] === k && (by[1] > 0 ? <ArrowUp aria-hidden className="size-4" /> : <ArrowDown aria-hidden className="size-4" />)}</button></th>
  const td = "px-2 py-3 whitespace-nowrap md:px-2.5", none = <span className="text-muted-foreground">–</span>
  return (
    <>
      <div className="grid gap-3 md:grid-cols-[2fr_1fr_1fr]"><label className="relative block"><span className="sr-only">Search members</span><Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" /><Input id="m-find" type="search" autoCapitalize="none" autoComplete="off" placeholder="Name, username or email" className="bg-card pl-12" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <div className="grid grid-cols-2 gap-3 md:contents"><NativeSelect aria-label="Status" id="m-status" value={f} onChange={(e) => setF(e.target.value)}>{FILTERS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</NativeSelect><NativeSelect aria-label="Invite code" id="m-code" value={code} onChange={(e) => setCode(e.target.value)}><option value="">All codes</option>{codes.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</NativeSelect></div></div>
      <div className="overflow-hidden rounded-3xl bg-card"><div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Members">
        <table className="w-full border-collapse text-[15px]"><thead><tr className="border-b text-left text-[13px] text-muted-foreground"><Head k="name">Member</Head><Head k="status">Status</Head><Head k="seen">Last here</Head><Head k="here" end>Days in 30</Head><Head k="ai" end>AI in 30 days</Head><Head k="alias">Invite code</Head><Head k="joined">Joined</Head></tr></thead>
          <tbody>{list.map((x) => { const [t, tone] = status(x, v.now); return <tr key={x.id} onClick={() => setOpen(x.id)} className="cursor-pointer border-b last:border-0">
            <th scope="row" className="sticky left-0 z-10 max-w-34 bg-card p-0 text-left font-normal shadow-[6px_0_8px_-6px_rgb(23_22_43/0.14)] md:max-w-72"><button type="button" onClick={(e) => { e.stopPropagation(); setOpen(x.id) }} className="block min-h-14 w-full py-2 pr-2.5 pl-4.5 text-left"><span className="block truncate font-semibold">{x.name ?? x.email}</span><span className="block truncate text-[13px] text-muted-foreground">{x.username ? "@" + x.username : x.name ? x.email : "No name yet"}</span></button></th>
            <td className={td}><span className="flex gap-1.5">{x.owner ? <Pill tone="on">You</Pill> : <Pill tone={tone}>{t}</Pill>}</span></td><td className={td}>{brief(x.seen, v.now)}</td><td className={cn(td, "text-right")}>{x.owner ? none : x.here}</td><td className={cn(td, "text-right")}>{x.ai}</td><td className={td}>{x.code ? x.alias || x.code : none}</td><td className={cn(td, "pr-4.5")}>{date(x.joined)}</td></tr> })}</tbody></table></div>
        {!list.length && <p className="p-4.5 text-[15px]">Nobody matches. <button type="button" className="min-h-11 font-semibold text-link" onClick={() => { setQ(""); setF(""); setCode("") }}>Show everybody</button></p>}</div>
      <Quiet className="px-1.5">{list.length === v.members.length ? `${v.places[0]} of ${v.places[1]} accounts, yours included.` : `${list.length} of ${v.members.length} shown.`} <span className="md:hidden">Swipe the table for more columns. </span>You see accounts here, never health data.</Quiet>
      <Sheet open={!!m} onClose={() => setOpen("")} title={m ? nameOf(m) : ""}>{m && <One key={m.id} m={m} close={() => setOpen("")} />}</Sheet>
    </>
  )
}
function One({ m, close }: { m: Member; close: () => void }) {
  const { v, act, busy, err, clear, say } = use(), [code, setCode] = React.useState(""), [sure, setSure] = React.useState(false), [word, setWord] = React.useState(""), name = m.username ?? m.email
  React.useEffect(clear, [])
  const Do = ({ icon: I, children, ...p }: React.ComponentProps<"button"> & { icon: LucideIcon }) => <button type="button" disabled={busy} className="flex min-h-13 items-center gap-3 rounded-2xl bg-card px-4 text-left font-semibold disabled:opacity-60" {...p}><I aria-hidden className="size-5 shrink-0 text-link" />{children}</button>
  return (
    <div className="grid gap-3.5">
      <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-[15px]">{([["Email", m.email], ["Username", m.username ? "@" + m.username : "Not chosen yet"], ["Joined", date(m.joined)], ["Last here", when(m.seen, v.now)], ...(m.owner ? [] : [["Used PanaFit", `${m.here} of the last 30 days`] as const]), ["Setup", STEP[m.step]], ["Second login step", m.two ? "On" : "Off"], ...(v.settings.mail && !m.owner ? [["Emails", !m.email_ok ? "Address not confirmed" : m.news ? "Wants news" : "Important ones only"] as const] : []), ["Code in the debug log", m.tag], ["AI answers", `${m.ai} in 30 days`], ...(m.code ? [["Invite code", m.alias ? `${m.alias} (${m.code})` : m.code] as const] : [])] as const).map(([a, b]) => <React.Fragment key={a}><dt className="text-muted-foreground">{a}</dt><dd className="text-right font-semibold wrap-anywhere">{b}</dd></React.Fragment>)}</dl>
      {m.asked && !code && <p className="rounded-2xl bg-alert px-4 py-3 text-[15px]">Asked for a new password {when(m.asked, v.now)}. Be sure it is really them, for example with a call.</p>}
      {code && <div role="status" className="grid gap-3 rounded-2xl bg-secondary p-4"><p className="font-semibold">Send this link to {m.name ?? m.email}</p><p className="text-[15px] wrap-anywhere">{`${v.url}/#reset-${code}`}</p><Button size="sm" className="justify-self-start" onClick={async () => { try { await navigator.clipboard.writeText(`${v.url}/#reset-${code}`); say("Link copied") } catch { say("Copying did not work here. Select the link instead") } }}><Copy aria-hidden className="size-4.5" />Copy the link</Button><Quiet>They type their email and choose a new password. It works once, for 24 hours. Nobody but them ever knows the password, and the old one works until then.</Quiet></div>}
      {!sure && <div className="grid gap-2">
        <Do icon={KeyRound} onClick={async () => { const r = await act({ do: "resetcode", id: m.id }); if (r?.reset) setCode(r.reset) }}>Reset password</Do>
        {v.settings.mail && !m.owner && m.email_ok && !m.paused && <Do icon={Mail} onClick={() => { writeTo(m.id); close() }}>Write an email</Do>}
        <Do icon={LogOut} onClick={() => act({ do: "signout", id: m.id }, m.owner ? "Your other devices are signed out" : "Signed out on all devices")}>{m.owner ? "Sign out my other devices" : "Sign out on all devices"}</Do>
        {m.two && !m.owner && <Do icon={ShieldOff} onClick={() => act({ do: "two_off", id: m.id }, "The second login step is off. Be sure it was really them who asked")}>Switch off the second login step</Do>}
        {!m.owner && <Do icon={m.paused ? PlayCircle : PauseCircle} onClick={() => act({ do: m.paused ? "resume" : "pause", id: m.id }, m.paused ? "They can log in again" : "Paused. Their data stays")}>{m.paused ? "Open the account again" : "Pause the account"}</Do>}
        {!m.owner && <Do icon={Trash2} onClick={() => setSure(true)}>Delete the account</Do>}</div>}
      {sure && <form className="grid gap-3 rounded-2xl bg-alert p-4" onSubmit={async (e) => { e.preventDefault(); if (await act({ do: "delete", id: m.id, confirm: word }, "The account and its data are deleted")) close() }}><p className="text-[15px]">This deletes the account and all health data at once. It cannot be undone, and a restored backup does not bring them back.</p><Field label={`Type ${name} to confirm`}><Input id="sure" autoCapitalize="none" autoComplete="off" value={word} onChange={(e) => setWord(e.target.value)} /></Field><div className="grid grid-cols-2 gap-3"><Button type="submit" disabled={busy || !word.trim()} className="bg-(--heart) text-background">Delete</Button><Button variant="secondary" onClick={() => setSure(false)}>Keep it</Button></div></form>}
      <Err>{err}</Err>
      {m.owner && <Quiet>This is your own account. You can delete it in the app, under Privacy and your data.</Quiet>}
    </div>
  )
}

/** Emails are on: nobody needs a code. The places, and who waits for one. */
function Joining() {
  const { v, act, busy, err } = use(), w = v.waiting ?? [], kept = w.filter((x) => x.until).length, free = Math.max(0, v.places[1] - v.places[0] - w.length)
  return (
    <div className="grid items-start gap-3.5 md:grid-cols-2">
      <Card><H2>Places</H2><p className="text-[28px] leading-none font-semibold">{v.places[0]} <span className="text-base font-normal">of {v.places[1]} taken</span></p><p className="text-[15px]">{v.settings.join_off ? "New accounts are closed. New people can join the waiting list." : free ? `Everybody can join without a code. ${free} ${free === 1 ? "place is" : "places are"} free.` : "No place is free. New people can join the waiting list."}</p><Quiet>Each address is confirmed with a code by email. You close new accounts on the Overview page. Accounts that stop before their name is entered are deleted after a week, and the place is free again.</Quiet></Card>
      <Card className="gap-1"><H2>Waiting list</H2>{w.length ? <ul>{w.map((x, i) => <Row key={x.email}><Two a={x.email} b={x.until ? `Has a place, kept until ${date(x.until)}` : `Number ${i - kept + 1}, since ${date(x.at)}`} /><Button size="sm" variant="ghost" disabled={busy} aria-label={`Remove ${x.email}`} onClick={() => act({ do: "wait_drop", email: x.email }, "Removed from the list")}>Remove</Button></Row>)}</ul> : <p className="text-[15px]">Nobody is waiting.</p>}<Err>{err}</Err><Quiet>When a place is free, the first person gets an email by itself and has a week to join. Then it is the next one's turn.</Quiet></Card>
    </div>
  )
}
function Invites() {
  const { v, act, busy, err, clear, say } = use(), [alias, setAlias] = React.useState(""), [edit, setEdit] = React.useState<Code | null>(null), [name, setName] = React.useState("")
  const copy = async (c: string) => { try { await navigator.clipboard.writeText(`${v.url}/#invite-${c}`); say("Link copied. It opens PanaFit with the code filled in") } catch { say(`Copying did not work here. The code is ${c}`) } }
  if (v.settings.mail) return <Joining />
  return (
    <div className="grid items-start gap-3.5 md:grid-cols-2">
      <Card className="md:col-span-2"><H2>Codes are needed while emails are off</H2><p className="text-[15px]">Switch on Emails to members on the Overview page. Then everybody can join without a code until the {v.places[1]} places are taken, and after that there is a waiting list.</p></Card>
      <Card><H2>New invite code</H2><form className="grid gap-3.5" onSubmit={async (e) => { e.preventDefault(); if (await act({ do: "code", alias: alias.trim() }, "The code is ready")) setAlias("") }}><Field label="Alias (only you see it)"><Input id="i-alias" maxLength={40} autoComplete="off" placeholder="For example: Swim club" value={alias} onChange={(e) => setAlias(e.target.value)} /></Field><Button type="submit" disabled={busy}>Create code</Button></form>{!edit && <Err>{err}</Err>}<Quiet>Any number of people can use a code until you disable it. PanaFit has {v.places[0]} of {v.places[1]} accounts.</Quiet></Card>
      <Card className="gap-1"><H2>Codes</H2>{v.codes.length ? <ul>{v.codes.map((c) => <li key={c.code} className="grid gap-1 border-b py-3 last:border-0"><div className={cn("flex items-center gap-3", !c.on && "text-muted-foreground")}><Two a={c.alias || c.code} b={<>{c.alias && <span className="tracking-[1px]">{c.code}, </span>}{c.used} joined{!c.on && ", disabled"}</>} /><Switch on={c.on} set={(x) => !busy && act({ do: "code_on", code: c.code, value: x }, x ? "The code works again" : "The code is disabled")} label={`${c.alias || c.code} can be used`} /></div>
        <div className="flex gap-1"><Button size="sm" variant="ghost" className="px-0 pr-3" disabled={!c.on} aria-label={`Copy the link for ${c.alias || c.code}`} onClick={() => copy(c.code)}><Copy aria-hidden className="size-4.5" />Copy link</Button><Button size="sm" variant="ghost" className="px-3" aria-label={`Change the alias of ${c.alias || c.code}`} onClick={() => { clear(); setName(c.alias); setEdit(c) }}><Pencil aria-hidden className="size-4.5" />{c.alias ? "Rename" : "Add alias"}</Button></div></li>)}</ul> : <p>No codes yet.</p>}</Card>
      <Card><H2>Invites by members</H2><div className="flex items-center gap-3"><Two a="Invites for each member" b={v.settings.guests ? "Personal links, each for one person and 14 days" : "Members cannot invite"} /><NativeSelect aria-label="Invites for each member" id="i-guests" className="w-24 shrink-0" value={v.settings.guests} disabled={busy} onChange={(e) => act({ do: "guests", value: +e.target.value }, +e.target.value ? "Saved" : "Members cannot invite any more")}>{Array.from({ length: 11 }, (_, i) => <option key={i} value={i}>{i || "None"}</option>)}</NativeSelect></div>
        {v.guests.length ? <ul className="border-t">{v.guests.map((g, i) => <Row key={i}><Two a={g.by} b={g.used ? (g.who ? `${g.who} joined` : "Used, the account is gone") : `Not used yet, works until ${date(g.until)}`} />{g.used && <Pill tone="on">Used</Pill>}</Row>)}</ul> : <p className="text-[15px]">No member has invited anybody yet.</p>}<Quiet>With None, links that are not used yet stop working too. The {v.places[1]} places stay the limit for everybody.</Quiet></Card>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit ? `Alias for ${edit.code}` : ""}>{edit && <form className="grid gap-3.5" onSubmit={async (e) => { e.preventDefault(); if (await act({ do: "alias", code: edit.code, alias: name.trim() }, "Saved")) setEdit(null) }}><Field label="Alias"><Input id="i-name" maxLength={40} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} /></Field><Quiet>Only you see it: here, in the members table and in the statistics. People still type the code.</Quiet><Err>{err}</Err><Button type="submit" disabled={busy}>Save</Button></form>}</Sheet>
    </div>
  )
}

const LINE: Record<string, string> = { haiku: "Fastest and cheapest", sonnet: "Good balance of speed and quality", opus: "Stronger, slower", fable: "Strongest, slowest, most expensive" }
const cost = (p: Price) => (p ? `$${p[0]} read, $${p[1]} written, a million tokens` : "Price not known here yet")
/** The key to Anthropic and the model for each job. The key can be replaced here, but never read. */
function Ai() {
  const { v, act, busy, err, clear } = use(), a = v.ai, [form, setForm] = React.useState<"" | "add" | "drop">(""), [key, setKey] = React.useState(""), [pw, setPw] = React.useState(""), [all, setAll] = React.useState<Model[] | null>(null), [bad, setBad] = React.useState(""), [job, setJob] = React.useState<"" | "coach" | "rest">(""), [pick, setPick] = React.useState(""), [p, setP] = React.useState(["", ""])
  const load = () => { setBad(""); call("/api/admin/models").then((r) => setAll(r.models)).catch((e: Error) => setBad(e.message)) }
  React.useEffect(() => { if (a.key) load(); else setAll(null) }, [a.key, a.last])
  const open = (x: "" | "add" | "drop") => { clear(); setKey(""); setPw(""); setForm(x) }, title = (id: string) => all?.find((m) => m.id === id)?.name ?? id
  const show = (id: string) => { const c = all?.find((m) => m.id === id)?.price ?? a.prices[id]; setPick(id); setP(c ? c.map(String) : ["", ""]) }, start = (j: "coach" | "rest") => { clear(); setJob(j); show(a.models[j]) }
  const chosen = p.map((x) => +x.replace(",", ".")), fine = p.every((x) => x.trim()) && chosen.every((x) => x >= 0)
  return (
    <div className="grid items-start gap-3.5 md:grid-cols-2">
      <Card><div className="flex items-center justify-between gap-3"><H2>Anthropic key</H2><Pill tone={a.key ? "on" : "warn"}>{a.key ? "Connected" : "Missing"}</Pill></div>
        <p className="text-[15px]">{a.from === "page" ? <>Ends in <b className="font-semibold">{a.last}</b>. You connected it here.</> : a.from === "secret" ? <>Ends in <b className="font-semibold">{a.last}</b>. It comes from the secret ANTHROPIC_API_KEY at Cloudflare. A key you connect here takes its place.</> : "The coach, plans and AI insights need a key from the Claude Console. Set a spend limit there."}</p>
        {form ? <form className="grid gap-3.5" onSubmit={async (e) => { e.preventDefault(); if (await act({ do: "key", key: form === "add" ? key.trim() : "", password: pw }, form === "add" ? "Anthropic is connected" : "The key is removed")) open("") }}>
          {form === "add" ? <Field label="Key"><Input id="a-key" type="password" autoComplete="off" spellCheck={false} placeholder="sk-ant-…" value={key} onChange={(e) => setKey(e.target.value)} /></Field> : <p className="text-[15px]">The coach stops until there is a new key.</p>}
          <Field label="Your password"><Input id="a-pw" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field><Err>{err}</Err>
          <div className="grid grid-cols-2 gap-3"><Button type="submit" disabled={busy || !pw || (form === "add" && !key.trim())}>{form === "drop" ? "Remove" : busy ? "Checking…" : "Connect"}</Button><Button variant="secondary" onClick={() => open("")}>Cancel</Button></div></form>
          : <div className="flex gap-2"><Button size="sm" variant={a.key ? "secondary" : "default"} onClick={() => open("add")}>{a.key ? "Replace" : "Connect a key"}</Button>{a.from === "page" && <Button size="sm" variant="ghost" onClick={() => open("drop")}>Remove</Button>}</div>}
        <Quiet>The key is checked with Anthropic, then kept in PanaFit's own storage at Cloudflare. It cannot be read again here, and it is not in the debug log.</Quiet></Card>
      <Card className="gap-1"><H2>Models</H2><ul>{([["coach", "Coach chat"], ["rest", "Plans and Sunday insights"]] as const).map(([j, t]) => <Row key={j} onClick={a.key ? () => start(j) : undefined}><Two a={t} b={`${title(a.models[j])}: ${cost(a.prices[a.models[j]])}`} /></Row>)}</ul>{!a.key && <Quiet>Connect a key to choose models.</Quiet>}{bad && !job && <Err>{bad}</Err>}</Card>
      <Card className="gap-2.5"><H2>AI for other members</H2><div className="flex items-center gap-3"><Two a="I told the data protection commissioner" b={v.settings.ai_told ? "AI works for members who allow it" : "Until then, AI works only for you"} /><Switch on={!!v.settings.ai_told} set={(x) => act({ do: "ai_told", value: x }, x ? "Members can use AI now" : "AI works only for you")} label="I told the data protection commissioner" /></div><Quiet>AI sends health data to the USA. The law of Cyprus asks you to tell the commissioner before that happens (Law 125(I)/2018, section 17). The letter is in your data protection file.</Quiet></Card>
      <Card className="gap-2.5"><H2>Limits</H2><div className="flex items-center gap-3"><Two a="AI for everybody" b={v.settings.ai_off ? "Off" : "On, for members who allowed it"} /><Switch on={!v.settings.ai_off} set={(x) => act({ do: "ai_off", value: !x }, x ? "AI is on" : "AI is off")} label="AI for everybody" /></div><Quiet>At most {a.each} answers a day for each member and {num(a.all)} for everybody together. Today: {num(a.days[a.days.length - 1])}. The limits are in worker/wrangler.jsonc.</Quiet></Card>
      <Sheet open={!!job} onClose={() => setJob("")} title={job === "coach" ? "Model for the coach chat" : "Model for plans and insights"}>{job && <form className="grid gap-3.5" onSubmit={async (e) => { e.preventDefault(); if (await act({ do: "model", for: job, model: pick, price: chosen }, `${title(pick)} answers from now on`)) { setJob(""); load() } }}>
        {all ? <div role="radiogroup" aria-label="Model" className="grid gap-2">{all.map((m) => <label key={m.id} className={cn("flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl bg-card px-4 py-2.5", pick === m.id && "ring-2 ring-primary")}><input type="radio" name="model" className="size-5 shrink-0 accent-(--primary)" checked={pick === m.id} onChange={() => show(m.id)} /><Two a={m.name} b={<>{LINE[m.line]}<br />{cost(m.price)}</>} /></label>)}</div> : bad ? <Err>{bad}</Err> : <p>Asking Anthropic for the list…</p>}
        {all && <div className="grid grid-cols-2 gap-3">{["Read, $ a million", "Written, $ a million"].map((t, i) => <Field key={t} label={t}><Input id={"a-p" + i} inputMode="decimal" value={p[i]} onChange={(e) => setP(p.map((x, k) => (k === i ? e.target.value : x)))} /></Field>)}</div>}
        <Quiet>The prices are only for your statistics. Before the change, the model gets one short test question.</Quiet><Err>{err}</Err>
        <div className="grid grid-cols-2 gap-3"><Button type="submit" disabled={busy || !all || !fine}>{busy ? "Testing…" : "Use this model"}</Button><Button variant="secondary" onClick={() => setJob("")}>Cancel</Button></div></form>}</Sheet>
    </div>
  )
}

/** The debug log: read the last lines here, or take everything along in one file. */
function Debug() {
  const { v, act, busy, say } = use(), [lines, setLines] = React.useState<string[] | null>(null), [bad, setBad] = React.useState(""), box = React.useRef<HTMLPreElement>(null)
  const show = () => { setBad(""); call("/api/admin/log").then((r) => setLines(r.lines)).catch((e: Error) => setBad(e.message)) }
  React.useEffect(() => { box.current?.scrollTo(0, 1e6) }, [lines])
  return (
    <Card><H2>Debug log</H2><Quiet>New versions, errors, slow answers and AI calls of the last 14 days. It never holds names, emails, keys or health data, so you can pass it on.</Quiet>
      <div className="flex flex-wrap gap-2">{demo ? <Button size="sm" onClick={() => say("Example: this saves a ZIP file")}><Download aria-hidden className="size-4.5" />Download</Button> : <a href="/api/admin/debug.zip" download className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-4.5 text-[15px] font-semibold text-white"><Download aria-hidden className="size-4.5" />Download</a>}<Button size="sm" variant="secondary" onClick={() => (lines ? setLines(null) : show())}>{lines ? "Hide" : "Show the last lines"}</Button></div><Err>{bad}</Err>
      {lines && <pre ref={box} tabIndex={0} aria-label="Debug log" className="max-h-80 overflow-auto rounded-2xl bg-[#17162b] p-3.5 text-[13px] leading-relaxed text-white">{lines.join("\n") || "Nothing yet."}</pre>}
      <div className="flex items-center gap-3 border-t pt-3.5"><Two a="Detailed log for one hour" b={v.settings.debug ? "On. Every request is written down, then it stops by itself" : "Switch it on, repeat the problem, then download"} /><Switch on={v.settings.debug} set={(x) => !busy && act({ do: "debug", value: x }, x ? "Every request is logged for an hour" : "The detailed log is off")} label="Detailed log for one hour" /></div></Card>
  )
}

/** For a date and time field: the clock of this device, without seconds. */
const local = (t: number) => new Date(t * 1000 - new Date(t * 1000).getTimezoneOffset() * 60000).toISOString().slice(0, 16)
function Back() {
  const { v, act, busy, err, clear } = use(), [form, setForm] = React.useState<"" | "restore" | "undo">(""), [to, setTo] = React.useState(""), [pw, setPw] = React.useState(""), b = v.restore, at = to ? Math.floor(Date.parse(to) / 1000) : 0
  const open = (x: "" | "restore" | "undo") => { clear(); setPw(""); setTo(local(Math.max(b.from, v.now - DAY))); setForm(x) }, fine = at >= b.from - 60 && at < v.now
  return (
    <Card><H2>Go back in time</H2><p className="text-[15px]">Cloudflare keeps every change of the last 30 days. If something went wrong, you can bring all data back to the minute before.</p>
      <Button size="sm" variant="secondary" className="justify-self-start" onClick={() => open("restore")}>Choose a moment</Button>
      {b.undo && <div className="flex items-center gap-3 border-t pt-3.5"><Two a="You restored the data" b={`On ${time(b.undo)}. What was there just before is kept too`} /><Button size="sm" variant="secondary" onClick={() => open("undo")}>Undo</Button></div>}
      <Sheet open={!!form} onClose={() => open("")} title={form === "undo" ? "Undo the restore?" : "Bring all data back?"}>{form && <form className="grid gap-3.5" onSubmit={(e) => { e.preventDefault(); act(form === "undo" ? { do: "undo", password: pw } : { do: "restore", at, password: pw }).then((r) => r && setForm("")) }}>
        {form === "undo" ? <p>All accounts and health data are again as they were just before you restored on <b className="font-semibold">{time(b.undo!)}</b>. Everything added after that is taken out.</p>
          : <><Field label="Back to"><Input id="r-at" type="datetime-local" min={local(b.from)} max={local(v.now)} value={to} onChange={(e) => setTo(e.target.value)} /></Field><Quiet>Any minute since {time(b.from)}.</Quiet><p>All accounts and health data go back to that minute. Everything added after it is taken out.</p></>}
        <ul className="grid list-disc gap-1.5 pl-5 text-[15px]">{form === "restore" && <li>You can undo it.</li>}<li>Everybody has to log in again. A password changed since then is the old one again.</li><li>Members who deleted their account or their health data stay deleted.</li><li>It takes less than a minute.</li></ul>
        <Field label="Your password"><Input id="r-pw" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field><Err>{err}</Err>
        <div className="grid grid-cols-2 gap-3"><Button type="submit" disabled={busy || !pw || (form === "restore" && !fine)} className="bg-(--heart) text-background">{form === "undo" ? "Undo" : "Restore"}</Button><Button variant="secondary" onClick={() => open("")}>Cancel</Button></div></form>}</Sheet></Card>
  )
}

function System() {
  const { v } = use(), s = v.system
  return (
    <div className="grid items-start gap-3.5 md:grid-cols-2">
      <div className="grid gap-3.5"><Back />
        <Card><H2>Server</H2><dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-[15px]">{([["App", s.version], ["Admin", s.admin], ["Running since", time(s.started)], ["Runs at", "Cloudflare"], ["Data is kept in", s.place === "eu" ? "The EU" : "Not set to the EU"], ["All data", mb(s.data)], ["Database step", `Accounts ${s.steps[0]}, health ${s.steps[1]}`]] as const).map(([a, b]) => <React.Fragment key={a}><dt className="text-muted-foreground">{a}</dt><dd className="text-right font-semibold">{b}</dd></React.Fragment>)}</dl></Card></div>
      <div className="grid gap-3.5"><Debug />
        <Card className="gap-2"><H2>Errors of the last 7 days</H2>{s.errors.length ? <ul>{s.errors.map((e, i) => <Row key={i}><Two a={e.what} b={time(e.at)} /></Row>)}</ul> : <p>None.</p>}<Quiet>Only the kind of error and the place in the code, never what a member typed.</Quiet></Card></div>
    </div>
  )
}

const Points = ({ of }: { of: string[] }) => <ul className="grid list-disc gap-1 pl-5 text-[15px]">{of.map((t) => <li key={t}>{t}</li>)}</ul>
function Versions() {
  const { v } = use(), [of, setOf] = React.useState<"app" | "admin">("app"), app = of === "app", ran = (x: string) => v.releases.filter((r) => (app ? r.version : r.admin) === x)
  return (
    <>
      <Card><H2>Updates</H2><p className="text-[15px]">New versions come from GitHub. You start them there with <b className="font-semibold">Run workflow</b>. They are tested first, and Cloudflare puts them live within a few minutes. Everybody stays logged in. The app and this page have their own numbers, but always go online together.</p>
        <a className="inline-flex h-11 items-center justify-self-start rounded-full bg-secondary px-4.5 text-[15px] font-semibold text-secondary-foreground" href={SOURCE + "/actions/workflows/release.yml"} target="_blank" rel="noreferrer">Open releases on GitHub</a>
        <Quiet>If a version causes trouble: in the Cloudflare dashboard, open the Worker panafit, then Deployments, and roll back to the one before. That takes both back. The data stays as it is.</Quiet></Card>
      <div role="group" aria-label="Versions of" className="grid grid-cols-2 gap-3">{([["app", "App", v.system.version], ["admin", "Admin", v.system.admin]] as const).map(([k, name, n]) => <button key={k} type="button" aria-pressed={of === k} onClick={() => setOf(k)} className={cn("grid min-h-19 content-center rounded-3xl border-2 bg-card px-5 text-left", of === k ? "border-link" : "border-transparent")}><span className="text-[15px] text-muted-foreground">{name}</span><span className="text-[22px] leading-tight font-semibold">{n}</span></button>)}</div>
      {(app ? v.versions : v.admins).map((x) => { const r = ran(x.version), on = x.version === (app ? v.system.version : v.system.admin); return (
        <Card key={x.version} className="gap-2.5"><div className="flex flex-wrap items-center gap-x-3 gap-y-1"><H2>{x.version}: {x.title}</H2>{on && <Pill tone="on">Running</Pill>}</div>
          <Quiet>Finished {date(Date.parse(x.date) / 1000)}. {r.length ? `Started here on ${time(r[r.length - 1].at)}.` : "Never ran on this server."}</Quiet>
          {x.new.length > 0 && <>{app && <p className="text-[15px] font-semibold">For members</p>}<Points of={x.new} /></>}
          {!!x.owner?.length && <><p className="text-[15px] font-semibold">For you</p><Points of={x.owner!} /></>}</Card>) })}
      {v.releases.length > 0 && <Card className="gap-1"><H2>What ran on this server</H2><ul>{v.releases.map((r, i) => <Row key={i}><Two a={`App ${r.version}${r.admin ? `, admin ${r.admin}` : ""}`} b={`${time(r.at)}${r.was ? "" : ", first start"}`} /></Row>)}</ul></Card>}
    </>
  )
}
/** Once after an update of this page: what is new. And when this window is older than the server: reload. */
const READ = { get: () => { try { return localStorage.getItem("fit.admin") } catch { return null } }, set: () => { try { localStorage.setItem("fit.admin", ADMIN) } catch { /* private window */ } } }
function News({ running }: { running: string }) {
  const [seen, setSeen] = React.useState(() => { const x = READ.get(); if (!x) READ.set(); return x ?? ADMIN }), i = ADMINS.findIndex((x) => x.version === seen), list = seen === ADMIN ? [] : ADMINS.slice(0, i < 0 ? 1 : i)
  if (running !== ADMIN) return <div role="status" className="flex items-center gap-3 rounded-2xl bg-foreground py-2 pr-2 pl-4 text-background"><span className="grow">This page was updated.</span><button type="button" className="min-h-11 rounded-xl bg-background px-4 font-semibold text-foreground" onClick={() => location.reload()}>Reload</button></div>
  if (!list.length) return null
  return <section aria-label="What is new here" className="grid gap-3 rounded-3xl bg-secondary px-5 py-4.5 text-secondary-foreground">{list.map((x) => <div key={x.version} className="grid gap-1.5"><H2>{x.version}: {x.title}</H2><Points of={x.new} /></div>)}<button type="button" className="min-h-11 justify-self-start rounded-full bg-card px-5 font-semibold" onClick={() => { READ.set(); setSeen(ADMIN) }}>Got it</button></section>
}
const Log = () => { const { v } = use(); return <Card className="gap-1"><H2>What was done here</H2>{v.log.length ? <ul>{v.log.map((l, i) => <Row key={i}><Two a={l.who ? `${l.what} ${l.who}` : l.what} b={time(l.at)} /></Row>)}</ul> : <p>Nothing yet.</p>}<Quiet>Kept for a year.</Quiet></Card> }

const Statistics = () => { const { say } = use(); return <StatsPage demo={demo} get={(d) => call("/api/admin/stats?days=" + d)} say={say} /> }

const Emails = () => { const { v, act, busy, err, clear } = use(); return <Letters {...{ v, act, busy, err, clear, date }} /> }

const TABS: [string, string, LucideIcon, React.FC][] = [["overview", "Overview", House, Overview], ["stats", "Statistics", ChartColumn, Statistics], ["members", "Members", Users, Members], ["invites", "Joining", Ticket, Invites], ["emails", "Emails", Mail, Emails], ["ai", "AI", Sparkles, Ai], ["system", "System", Server, System], ["versions", "Versions", Activity, Versions], ["log", "Log", ScrollText, Log]]
const Logo = () => <svg viewBox="0 0 100 100" className="size-8 shrink-0" aria-hidden><g transform="translate(-4 0)" fill="none" strokeWidth="15" strokeLinecap="round"><path d="M30 40V84" stroke="#fff" /><circle cx="54" cy="40" r="24" stroke="#fff" /><path d="M54 16A24 24 0 0 1 74.8 52" stroke="#ffb627" /></g></svg>

function Door({ known, open }: { known: boolean; open: (v: View) => void }) {
  const [mail, setMail] = React.useState(""), [pw, setPw] = React.useState(""), [err, setErr] = React.useState(""), [busy, setBusy] = React.useState(false)
  return (
    <main className="grid min-h-screen place-content-center gap-5 bg-[#17162b] px-5 text-white"><div className="flex items-center gap-2 text-2xl font-semibold"><Logo />PanaFit admin</div>
      <form className="grid w-[min(360px,88vw)] gap-3.5 rounded-3xl bg-card p-5 text-foreground" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(""); try { if (!known) await call("/api/auth/login", { email: mail, password: pw, remember: false }); open(await call("/api/admin/open", { password: pw })) } catch (x) { setErr((x as Say).code === 404 ? "This page is only for the owner." : (x as Error).message) } setBusy(false) }}>
        {!known && <Field label="Email"><Input id="a-mail" type="email" autoComplete="username" value={mail} onChange={(e) => setMail(e.target.value)} /></Field>}
        <Field label="Your password"><Input id="a-pw" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field><Err>{err}</Err><Button type="submit" disabled={busy || !pw || (!known && !mail)}>Open</Button><Quiet>It locks again after an hour without use.{demo && " This is an example, so any password works."}</Quiet></form></main>
  )
}
const at = () => TABS.find((t) => t[0] === location.hash.slice(1)) ?? TABS[0]
function Admin() {
  const [v, setV] = React.useState<View | null>(demo ? example : null), [door, setDoor] = React.useState<"" | "in" | "out">(""), [t, setT] = React.useState(at), [busy, setBusy] = React.useState(false), [err, setErr] = React.useState(""), [msg, setMsg] = React.useState(""), [wait, setWait] = React.useState(""), timer = React.useRef(0)
  const say = (x: string) => { setMsg(x); clearTimeout(timer.current); timer.current = window.setTimeout(() => setMsg(""), 5000) }
  const look = () => call("/api/admin").then((x) => { setV(x); setDoor("") }).catch((e: Say) => { if (e.code === 401) { setV(null); setDoor("out") } else if (e.code === 423) { setV(null); setDoor("in") } else if (e.code === 404) location.href = "/"; else setErr(e.message) })
  React.useEffect(() => { const go = () => { setT(at()); setErr(""); scrollTo(0, 0) }; addEventListener("hashchange", go); if (demo) return; look(); const f = setInterval(() => !document.hidden && look(), 6e4); return () => clearInterval(f) }, [])
  const act: Ctx["act"] = async (b, done) => {
    const b0 = b as { do: string }
    setBusy(true); setErr("")
    try {
      const r: View = await call("/api/admin", b); setV(r); if (done) say(done)
      if (r.restarting) {
        setWait(b0.do === "undo" ? "Undoing the restore" : "Bringing the data back")
        if (demo) setTimeout(() => { setWait(""); say("Example: the data is back") }, 1800)
        else { let good = 0; const again = setInterval(async () => { try { good = (await fetch("/health")).ok ? good + 1 : 0 } catch { good = 0 } if (good > 2) { clearInterval(again); location.reload() } }, 2500) }
      }
      return r
    } catch (e) { const x = e as Say; if (x.code === 401 || x.code === 423) look(); else setErr(x.message) } finally { setBusy(false) }
  }
  if (door) return <Door known={door === "in"} open={(x) => { setV(x); setDoor("") }} />
  if (wait) return <main className="grid min-h-screen place-content-center gap-2 bg-[#17162b] px-5 text-white"><h1 className="text-2xl">{wait}</h1><p>This page opens again by itself, usually within a minute.</p></main>
  if (!v) return <p className="p-7">{err || "Loading…"}</p>
  const Screen = t[3]
  return (
    <C.Provider value={{ v, act, busy, err, clear: () => setErr(""), say }}>
      <header className="bg-[#17162b] text-white"><div className="mx-auto flex max-w-[1080px] items-center gap-2 px-4 pt-[calc(10px+env(safe-area-inset-top))] pb-2.5"><Logo /><span className="text-xl font-semibold">PanaFit admin</span><span className="ml-1 rounded-full bg-white/15 px-2.5 text-[13px] leading-6 font-semibold">{v.system.admin}</span>
        <button type="button" aria-label="Lock this page" className="ml-auto grid size-11 place-items-center rounded-full" onClick={async () => { await call("/api/admin/lock", {}); setV(null); setDoor("in") }}><Lock aria-hidden className="size-5" /></button></div>
        <nav aria-label="Admin" className="mx-auto max-w-[1080px] overflow-x-auto px-2 [scrollbar-width:none]"><div className="flex w-max gap-1 pb-2">{TABS.map(([id, name, I]) => <a key={id} href={"#" + id} ref={t[0] === id ? (e) => e?.scrollIntoView({ block: "nearest", inline: "center" }) : undefined} aria-current={t[0] === id ? "page" : undefined} className={cn("flex min-h-11 items-center gap-2 rounded-full px-3.5 text-[15px] font-semibold", t[0] === id ? "bg-white text-[#17162b]" : "text-white/85")}><I aria-hidden className="size-4.5" />{name}</a>)}</div></nav></header>
      <main className="mx-auto grid max-w-[1080px] gap-3.5 px-4 pt-5 pb-28"><News running={v.system.admin} /><h1 className="px-1.5 text-[28px] leading-tight">{t[1]}</h1><Screen />{demo && <Quiet className="pt-2 text-center">Example data. Nothing here is real.</Quiet>}</main>
      {msg && <p role="status" className="fixed inset-x-4 top-[calc(12px+env(safe-area-inset-top))] z-60 mx-auto max-w-[480px] rounded-2xl bg-foreground px-4 py-3 text-center text-background">{msg}</p>}
    </C.Provider>
  )
}
createRoot(document.getElementById("root")!).render(<Admin />)
