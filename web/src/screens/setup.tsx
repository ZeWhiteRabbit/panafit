import * as React from "react"
import { Ban, CalendarDays, ChartLine, Check, ChevronLeft, ChevronRight, Clock, Dumbbell, ExternalLink, EyeOff, Flag, Hand, HeartPulse, KeyRound, LifeBuoy, MailCheck, Moon, Ruler, ShieldCheck, Smile, Sparkles, Target, UserRoundPlus, Users, Watch as WatchIcon, type LucideIcon } from "lucide-react"
import { Card, Quiet, Row, SportIcon } from "@/components/kit"
import { TONE, useBar, type Tone } from "@/components/head"
import { Tip } from "@/components/ui/tip"
import { SportPicker } from "@/components/sport-picker"
import { Button } from "@/components/ui/button"
import { Choice } from "@/components/ui/toggle-group"
import { Field, Input } from "@/components/ui/field"
import { APP, call, demo, openTrackers, returned, say, setMe, useMe, who, type Me } from "@/lib/account"
import policy from "@/privacy.html?raw"
import terms from "@/terms.html?raw"
import { Sheet } from "@/components/ui/drawer"
import { HELP, INFO, SOON, SOURCE } from "@/lib/links"
import { bmi, healthy, words } from "@/lib/body"
import { EXPORTS, SERVICES, trackerName, type Found } from "@/lib/sources"
import { get, load, refresh, save, setWeight, starter, useStore } from "@/lib/store"
import { addDays, cn, dayMonth, dur, key, monday, num, parseDay, weekday } from "@/lib/utils"

export const Mark = ({ size, main = "#fff" }: { size: number; main?: string }) => <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`${APP} logo`}><g transform="translate(-4 0)" fill="none" strokeWidth="15" strokeLinecap="round"><path d="M30 40V84" stroke={main} /><circle cx="54" cy="40" r="24" stroke={main} /><path d="M54 16A24 24 0 0 1 74.8 52" stroke="#ffb627" /></g></svg>

/** Runs one request at a time and keeps the message to show. */
export function useSend() {
  const [busy, setBusy] = React.useState(false), [err, setErr] = React.useState("")
  return { busy, err, setErr, send: async (f: () => Promise<unknown>) => { if (busy) return; setBusy(true); setErr(""); try { await f() } catch (e) { setErr(say(e)) } setBusy(false) } }
}
export const Err = ({ children }: { children: string }) => (children ? <p role="alert" className="rounded-2xl bg-alert px-4 py-3 text-[15px]">{children}</p> : null)

/** The ring from the logo closes a little with every step. The colors mean the same as in the app. */
const TOTAL = 9
const PART = (n = 0): [string, Tone] => (n > 8 ? ["Your tracker", "app"] : n > 5 ? ["Your training", "move"] : n > 3 ? ["Your health", "rest"] : ["Your account", "app"])
let before = 0                                          // where the ring was on the previous screen, so it moves on from there
function Ring({ n = 0, icon: I, color }: { n?: number; icon: LucideIcon; color: string }) {
  const [at, setAt] = React.useState(before), C = 2 * Math.PI * 44
  React.useEffect(() => { const f = requestAnimationFrame(() => setAt(n)); before = n; return () => cancelAnimationFrame(f) }, [n])
  return (
    <div className="relative size-26 shrink-0 max-[359px]:size-20"><svg viewBox="0 0 104 104" className="size-full" aria-hidden><circle cx="52" cy="52" r="44" fill="none" stroke="currentColor" strokeOpacity=".24" strokeWidth="13" /><circle cx="52" cy="52" r="44" fill="none" stroke={color} strokeWidth="13" strokeLinecap="round" strokeDasharray={`${(at / TOTAL) * C} ${C}`} strokeOpacity={at ? 1 : 0} transform="rotate(-90 52 52)" style={{ transition: "stroke-dasharray .7s ease-out" }} /></svg><I aria-hidden size={34} strokeWidth={1.9} className="absolute inset-0 m-auto" /></div>
  )
}
function Step({ n, icon, back, title, sub, children, foot, onSubmit }: { n?: number; icon: LucideIcon; back?: string; title: string; sub?: React.ReactNode; children?: React.ReactNode; foot: React.ReactNode; onSubmit?: () => void }) {
  const h = React.useRef<HTMLHeadingElement>(null), [part, tone] = PART(n), t = TONE[tone], bar = React.useRef<HTMLFormElement>(null)
  useBar(bar, tone)
  React.useEffect(() => { scrollTo(0, 0); h.current?.focus({ preventScroll: true }) }, [])
  return (
    <form ref={bar} noValidate className="mx-auto flex min-h-dvh max-w-[480px] flex-col" style={{ background: t.background }} onSubmit={(e) => { e.preventDefault(); onSubmit?.() }}>
      <header className="px-5 pt-[calc(12px+env(safe-area-inset-top))] pb-6" style={{ color: t.color }}>
        <div className="flex min-h-11 items-center gap-1">{back && <a href={"#" + back} aria-label="Back" className="-ml-3 grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-current"><ChevronLeft className="size-6" /></a>}{n && <p className="text-[15px] font-medium">{part}<span className="sr-only">,</span><span className="ml-2 rounded-full bg-black/20 px-2.5 py-1 text-[13px]">{n} of {TOTAL}</span></p>}</div>
        <div className="mt-2 flex items-center justify-between gap-4"><div className="min-w-0"><h1 ref={h} tabIndex={-1} className="text-[29px] leading-[1.15] outline-none max-[359px]:text-[25px]">{title}</h1>{sub && <p className="mt-2 text-[15px] leading-snug wrap-anywhere">{sub}</p>}</div><Ring n={n} icon={icon} color={t.ring} /></div>
      </header>
      <div className="rise flex grow flex-col gap-3.5 rounded-t-[30px] bg-background px-5 text-foreground pt-6 pb-[calc(24px+env(safe-area-inset-bottom))]">{children}<div className="mt-auto grid gap-2 pt-4">{foot}</div></div>
    </form>
  )
}
const go = (s: string) => { location.hash = s }
const mail = { to: "", invite: "", reset: "", pin: "", place: "", list: false, ask: false }      // the address in use, kept between the screens

/** A small picture of the app itself, with example numbers. */
function Peek() {
  const box = "rounded-[24px] p-4 text-[#17162b]", dot = "grid size-7 place-items-center rounded-full text-white"
  return (
    <div aria-hidden className="mx-auto grid w-full max-w-[340px] grid-cols-2 gap-3 text-left">
      <div className="pop col-span-2 flex items-center justify-between rounded-[24px] bg-white/14 p-4"><div><div className="text-[15px] font-semibold">Steps</div><div className="mt-1.5 text-[40px] leading-none font-semibold">8,240</div><div className="mt-1.5 text-[15px]">Only 1,760 to go</div></div><svg viewBox="0 0 104 104" className="size-23"><circle cx="52" cy="52" r="44" fill="none" stroke="#fff" strokeOpacity=".24" strokeWidth="13" /><circle cx="52" cy="52" r="44" fill="none" stroke="#ffb627" strokeWidth="13" strokeLinecap="round" strokeDasharray="227 277" transform="rotate(-90 52 52)" className="draw" /></svg></div>
      <div className={cn(box, "pop bg-[#f1e3fa]")} style={{ animationDelay: ".08s" }}><span className={cn(dot, "bg-[#7a3fa0]")}><Moon size={16} /></span><div className="mt-2.5 text-[26px] leading-none font-semibold">7h 42m</div><div className="mt-1.5 text-sm">A good night</div></div>
      <div className={cn(box, "pop bg-[#f1e3fa]")} style={{ animationDelay: ".16s" }}><span className={cn(dot, "bg-[#7a3fa0]")}><HeartPulse size={16} /></span><div className="mt-2.5 text-[26px] leading-none font-semibold">54<span className="ml-1 text-sm font-medium">ms</span></div><div className="mt-1.5 text-sm">HRV as usual</div></div>
      <div className={cn(box, "pop col-span-2 flex items-center gap-3 bg-white py-3.5")} style={{ animationDelay: ".24s" }}><SportIcon sport="Swim" /><div><div className="text-[13px] text-[#5b5a72]">Today's session</div><div className="text-[17px] leading-snug font-semibold">Easy swim, 30 min</div></div></div>
    </div>
  )
}
function Welcome() {
  const b = "flex min-h-[54px] items-center justify-center rounded-full text-[17px] font-semibold"
  React.useEffect(() => { before = 0 }, [])
  return (
    <main className="mx-auto flex min-h-dvh max-w-[600px] flex-col gap-6 bg-[#5b3df5] px-6 pt-[calc(24px+env(safe-area-inset-top))] pb-[calc(24px+env(safe-area-inset-bottom))] text-white">
      <div className="flex items-center gap-2.5"><Mark size={40} /><span className="text-[24px] font-semibold tracking-[-0.3px]">{APP}</span></div>
      <div className="grid grow content-center"><Peek /></div>
      <div className="text-center"><h1 className="text-[32px] leading-[1.12] text-balance">Your tracker data, turned into a plan</h1><p className="mt-2.5 text-base">See how you are doing, and what to do next.</p></div>
      <div className="mx-auto grid w-full max-w-[400px] gap-3">{mail.invite && <p role="status" className="flex items-center justify-center gap-2 font-semibold"><Check aria-hidden className="size-5" />You are invited</p>}{mail.place && <p role="status" className="flex items-center justify-center gap-2 font-semibold"><Check aria-hidden className="size-5" />Your place is ready</p>}<a href="#create" className={cn(b, "bg-white text-[#3d23c4]")}>Create account</a><a href="#login" className={cn(b, "bg-[#4429cf] text-white")}>Log in</a><p className="mt-0.5 text-center text-sm leading-relaxed">Free beta for people with a Garmin<br />Your data is private and stored in the EU<br /><a href={SOURCE} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Open source, on GitHub</a></p></div>
    </main>
  )
}
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
type Door = { door: "open" | "full" | "off" | "code"; list: boolean; places: number }
/** Email, typed twice. */
function useEmail(clear: () => void) {
  const [v, setV] = React.useState({ email: mail.to, again: mail.to }), differ = v.again.trim() !== "" && !same(v.email, v.again), email = v.email.trim()
  const on = (k: keyof typeof v) => ({ value: v[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => { setV({ ...v, [k]: e.target.value }); clear() } }), box = { type: "email", autoCapitalize: "none", autoCorrect: "off", spellCheck: false, placeholder: "you@example.com" }
  const why = !email ? "Enter your email." : !v.again.trim() ? "Type your email a second time." : differ ? "The two email addresses are not the same. Check both." : ""
  const fields = <Card><Field label="Email"><Input id="email" autoComplete="email" {...box} {...on("email")} /></Field><Field label="Email again"><Input id="again" autoComplete="off" {...box} {...on("again")} aria-invalid={differ} /></Field>
    <p role="status" className="flex items-center gap-1.5 text-[15px] font-semibold text-good-foreground empty:hidden">{v.again.trim() && !differ && /^\S+@\S+\.\S{2,}$/.test(email) ? <><Check aria-hidden className="size-5" />Both are the same</> : null}</p></Card>
  return { email, why, fields }
}
const GARMIN = "The beta is for people with a Garmin watch or band."
/** Whether there is a place decides what somebody sees: the account, or the waiting list. A kept place, from the waiting list, always opens the account. */
function Create() {
  const [d, setD] = React.useState<Door | null>(null), [bad, setBad] = React.useState("")
  React.useEffect(() => { call("/api/door").then((x) => { mail.list = x.list; setD(x) }).catch((e) => setBad(say(e))) }, [])
  if (!d) return <Step icon={UserRoundPlus} n={1} back="welcome" title="Create your account" foot={bad ? <Button onClick={() => location.reload()}>Try again</Button> : null}><Err>{bad}</Err></Step>
  return !mail.place && (d.door === "full" || d.door === "off") ? <Waiting d={d} /> : <NewAccount coded={d.door === "code"} />
}
function NewAccount({ coded }: { coded: boolean }) {
  const [invite, setInvite] = React.useState(mail.invite), [ask, setAsk] = React.useState(coded), s = useSend(), { email, why, fields } = useEmail(() => s.setErr(""))
  const next = () => (why ? s.setErr(why) : ask && !invite.trim() ? s.setErr(coded ? "Enter your invite code." : "Enter your code from Cloudflare.")
    : s.send(async () => { const a = { email, invite: ask ? invite.trim() : "", place: mail.place }; const r = await call("/api/auth/check", a); if (r.code) return setAsk(true); Object.assign(mail, { to: a.email, invite: a.invite, pin: "", ask: !!r.pin }); go(r.pin ? "code" : "password") }))
  return (
    <Step icon={UserRoundPlus} n={1} back="welcome" title="Create your account" sub={mail.place ? "Your place is waiting. Use the address that was on the waiting list." : "Your email is your login, so please type it twice."} onSubmit={next} foot={<><Button type="submit" disabled={s.busy}>Continue</Button><Button asChild variant="ghost"><a href="#login">I already have an account</a></Button></>}>
      {fields}
      {ask && <Card><Field label={coded ? "Invite code" : "Your code from Cloudflare"}><Input id="invite" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} maxLength={12} placeholder="XXXX-XXXX" className="text-lg font-semibold tracking-[2px] uppercase placeholder:font-normal" value={invite} onChange={(e) => { setInvite(e.target.value); s.setErr("") }} /></Field></Card>}
      <Quiet className="px-1.5">{GARMIN}</Quiet><Err>{s.err}</Err>
      {demo && <Quiet className="px-1.5">This is a preview: use any address. Nothing leaves this browser.</Quiet>}
    </Step>
  )
}
/** No place is free: an address on the list, confirmed with a code. */
function Waiting({ d }: { d: Door }) {
  const s = useSend(), { email, why, fields } = useEmail(() => s.setErr("")), title = d.door === "off" ? (SOON ? "The beta is not open yet" : "Nobody can join right now") : "The beta is full"
  const back = <Button asChild variant="ghost"><a href="#login">I already have an account</a></Button>
  if (!d.list) return <Step icon={Users} back="welcome" title={title} sub="We are not taking new members at the moment." foot={back}><Card><p>Write to <a className="font-semibold text-link wrap-anywhere" href={"mailto:" + INFO}>{INFO}</a>, and we tell you when that changes.</p></Card></Step>
  return (
    <Step icon={Users} back="welcome" title={title} sub={d.door === "off" ? (SOON ? "It opens as soon as Garmin has approved PanaFit. Join the waiting list, and we write to you then." : "Join the waiting list, and we write to you when it opens again.") : `All ${d.places} places are taken. Join the waiting list, and we write to you when one is free.`} onSubmit={() => (why ? s.setErr(why) : s.send(async () => { await call("/api/auth/wait", { email }); mail.to = email; go("wait") }))} foot={<><Button type="submit" disabled={s.busy}>Join the waiting list</Button>{back}</>}>
      {fields}<Quiet className="px-1.5">{GARMIN} We use your address only for the waiting list, and you can leave it with a link in every email.</Quiet><Err>{s.err}</Err>
    </Step>
  )
}
function WaitCode() {
  const [ok, setOk] = React.useState<{ line?: number } | null>(null), a = { email: mail.to }, { pin, s, fields, More } = usePin(() => call("/api/auth/wait", a))
  if (ok) return <Step icon={Check} title="You are on the list" sub={<>We write to <b className="font-semibold wrap-anywhere">{mail.to}</b> as soon as there is a place for you.</>} foot={<Button asChild><a href="#welcome">Done</a></Button>}><Card>{ok.line ? <p>You are number <b className="font-semibold">{ok.line}</b> in the line.</p> : <p>Your address is on the waiting list.</p>}<p>Your place is then kept for a week. There is nothing else to do now.</p></Card></Step>
  return (
    <Step icon={MailCheck} back="create" title="Check your email" sub={<>We sent a code to <b className="font-semibold wrap-anywhere">{mail.to}</b></>} foot={<><Button type="submit" disabled={s.busy}>Join the waiting list</Button>{More}</>}
      onSubmit={() => (pin.length < 6 ? s.setErr("Enter the 6 digits from the email.") : s.send(async () => setOk(await call("/api/auth/wait", { ...a, pin }))))}>{fields}</Step>
  )
}
/** From the link in an email of the waiting list. */
export function WaitOff({ code }: { code: string }) {
  const s = useSend(), [ok, setOk] = React.useState(false)
  return <main className="mx-auto grid min-h-dvh max-w-[480px] content-center gap-4 px-5"><h1 className="text-[30px] leading-tight">{ok ? "You are off the list" : "Leave the waiting list?"}</h1><p>{ok ? "We deleted your address. You can join again at any time." : "We then delete your address, and a place that is kept for you goes to the next person."}</p><Err>{s.err}</Err>
    {ok ? <Button onClick={() => { location.hash = "welcome"; location.reload() }}>Open PanaFit</Button> : <Button disabled={s.busy} onClick={() => s.send(async () => { await call("/api/wait-off", { t: code }); setOk(true) })}>Leave the list</Button>}</main>
}
/** Six digits from an email. again: sends a new code. */
export function usePin(again: () => Promise<unknown>) {
  const [pin, setPin] = React.useState(""), [sent, setSent] = React.useState(false), s = useSend()
  const fields = <><Card><Field label="Code from the email"><Input id="pin" inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="000000" className="text-center text-2xl font-semibold tracking-[8px] placeholder:font-normal" value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, "").slice(0, 6)); s.setErr("") }} /></Field>
    <p role="status" className="text-[15px] text-muted-foreground">{sent ? "A new code is on its way. Older ones no longer work." : "It can take a minute. Look in your spam folder too."}</p></Card><Err>{s.err}</Err></>
  const More = <Button variant="ghost" disabled={s.busy} onClick={() => s.send(async () => { await again(); setPin(""); setSent(true) })}>Send a new code</Button>
  return { pin, s, fields, More }
}
function MailCode() {
  const a = { email: mail.to, invite: mail.invite, place: mail.place }, { pin, s, fields, More } = usePin(() => call("/api/auth/check", a))
  return (
    <Step icon={MailCheck} n={1} back="create" title="Check your email" sub={<>We sent a code to <b className="font-semibold wrap-anywhere">{mail.to}</b></>} foot={<><Button type="submit" disabled={s.busy}>Continue</Button>{More}</>}
      onSubmit={() => (pin.length < 6 ? s.setErr("Enter the 6 digits from the email.") : s.send(async () => { await call("/api/auth/pin", { ...a, pin }); mail.pin = pin; go("password") }))}>
      {fields}{demo && <Quiet className="px-1.5">This is a preview: no email was sent, and any 6 digits work.</Quiet>}
    </Step>
  )
}
/** A password field with a button to see what was typed. */
export function Secret({ id, label, value, set, fresh }: { id: string; label: string; value: string; set: (v: string) => void; fresh?: boolean }) {
  const [show, setShow] = React.useState(false)
  return <Field label={label}><span className="relative block"><Input id={id} type={show ? "text" : "password"} autoComplete={fresh ? "new-password" : "current-password"} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={200} className="pr-18" value={value} onChange={(e) => set(e.target.value)} /><button type="button" aria-pressed={show} aria-label="Show the password" className="absolute inset-y-0 right-1 min-w-14 rounded-xl px-3 text-[15px] font-semibold text-link" onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button></span></Field>
}
export const HINT = "At least 10 characters. A few random words are easy to remember."
/** A new password, typed twice, so that a typing mistake cannot lock anybody out. */
export function useTwice() {
  const [w, setW] = React.useState(""), [x, setX] = React.useState(""), differ = x !== "" && w !== x
  const why = w.length < 10 ? "Use at least 10 characters for your password." : !x ? "Type your password a second time." : differ ? "The two passwords are not the same. Check both." : ""
  const fields = (label: string, clear: () => void) => <><Secret id="password" label={label} fresh value={w} set={(v) => { setW(v); clear() }} /><Secret id="password2" label={`${label} again`} fresh value={x} set={(v) => { setX(v); clear() }} />
    <p role="status" className={cn("flex items-center gap-1.5 text-[15px] font-semibold empty:hidden", !differ && "text-good-foreground")}>{!x || w.length < 10 ? null : differ ? (w.startsWith(x) ? null : "These are not the same yet") : <><Check aria-hidden className="size-5" />Both are the same</>}</p><Quiet>{HINT}</Quiet></>
  return { w, why, fields }
}
const Keep = ({ on, set }: { on: boolean; set: (v: boolean) => void }) => <Tick on={on} set={set} title="Keep me signed in" text="On this device, for 90 days. Turn this off on a shared device." />
function Password() {
  const { w, why, fields } = useTwice(), [keep, setKeep] = React.useState(true), [ok, setOk] = React.useState(false), [news, setNews] = React.useState(false), s = useSend()
  const next = () => (why ? s.setErr(why) : !ok ? s.setErr("Confirm the terms of use and the privacy policy.") : s.send(async () => { await call("/api/auth/join", { email: mail.to, invite: mail.invite, place: mail.place, pin: mail.pin, password: w, policy: ok, remember: keep, news }); Object.assign(mail, { to: "", invite: "", pin: "", place: "", ask: false }) }))
  return (
    <Step icon={KeyRound} n={2} back="create" title="Choose a password" sub={`For ${mail.to}`} onSubmit={next} foot={<Button type="submit" disabled={s.busy}>Create account</Button>}>
      <input type="email" autoComplete="username" value={mail.to} readOnly hidden />
      <Card>{fields("Password", () => s.setErr(""))}</Card>
      <Keep on={keep} set={setKeep} /><Confirm on={ok} set={(x) => { setOk(x); s.setErr("") }} />
      {mail.ask && <Tick on={news} set={setNews} title="Send me news about PanaFit" text="Optional, by email, when there is a new version. You can stop it at any time." />}<Err>{s.err}</Err>
    </Step>
  )
}
/** The second step: six digits from the authenticator app, or a recovery code. */
const Second = ({ v, set }: { v: string; set: (x: string) => void }) => <Card><Field label="Code from your authenticator app"><Input id="code2" autoFocus autoComplete="one-time-code" autoCapitalize="characters" autoCorrect="off" spellCheck={false} maxLength={12} placeholder="000000" className="text-center text-2xl font-semibold tracking-[6px] placeholder:font-normal" value={v} onChange={(e) => set(e.target.value)} /></Field><Quiet>No phone at hand? Type one of your recovery codes. Lost both? Write to <a className="font-semibold text-link wrap-anywhere" href={"mailto:" + HELP}>{HELP}</a>.</Quiet></Card>
function Login() {
  const [v, setV] = React.useState(mail.to), [w, setW] = React.useState(""), [keep, setKeep] = React.useState(true), [two, setTwo] = React.useState(false), [c, setC] = React.useState(""), s = useSend()
  const send = () => s.send(async () => { const r = await call("/api/auth/login", { email: v.trim(), password: w, remember: keep, ...(two ? { code2: c } : {}) }); if (r.code2) return setTwo(true); mail.to = "" })
  if (two) return <Step key="two" icon={ShieldCheck} back="welcome" title="One more step" sub={`Your account ${v.trim()} is protected by a second step.`} onSubmit={() => (c.replace(/\W/g, "").length < 6 ? s.setErr("Enter the 6 digits, or a recovery code.") : send())} foot={<><Button type="submit" disabled={s.busy}>Log in</Button><Button type="button" variant="ghost" onClick={() => { setTwo(false); setC(""); s.setErr("") }}>Back</Button></>}><Second v={c} set={(x) => { setC(x); s.setErr("") }} /><Err>{s.err}</Err></Step>
  return (
    <Step icon={Hand} back="welcome" title="Welcome back" onSubmit={() => (!v.trim() || !w ? s.setErr("Enter your email and password.") : send())}
      foot={<><Button type="submit" disabled={s.busy}>Log in</Button><Button asChild variant="ghost"><a href="#forgot">Forgot your password?</a></Button></>}>
      <Card><Field label="Email"><Input id="email" type="email" autoComplete="username" autoCapitalize="none" value={v} onChange={(e) => { setV(e.target.value); mail.to = e.target.value.trim() }} /></Field><Secret id="password" label="Password" value={w} set={setW} /></Card>
      <Keep on={keep} set={setKeep} /><Err>{s.err}</Err>
    </Step>
  )
}
/** With emails on, a confirmed address gets a link at once. Otherwise the owner sees the request and sends the link. It opens the second screen with the code filled in. */
function Forgot() {
  const [v, setV] = React.useState(mail.to), [sent, setSent] = React.useState<"" | "mail" | "owner">(""), s = useSend(), code = <Button asChild variant="ghost"><a href="#reset">I have a reset code</a></Button>
  if (sent === "mail") return <Step icon={MailCheck} back="login" title="Check your email" sub="If there is an account with this address, a link is on its way." foot={<><Button asChild><a href="#login">Back to log in</a></Button>{code}</>}><Card><p>Open the link to choose a new password. It works once, for one hour.</p><p>Nothing after a few minutes? Look in your spam folder, or write to <a className="font-semibold text-link wrap-anywhere" href={"mailto:" + HELP}>{HELP}</a>.</p></Card></Step>
  if (sent) return <Step icon={LifeBuoy} back="login" title="Your request is in" sub="The person who runs PanaFit sees it now." foot={<Button asChild><a href="#login">Back to log in</a></Button>}><Card><p>They check that it is really you, then send you a link to choose a new password. It can help to send them a message too.</p><p>If you remember your password, just log in. The request then goes away.</p></Card>{code}</Step>
  return (
    <Step icon={LifeBuoy} back="login" title="Forgot your password?" sub="Enter your email, and you get a link to choose a new one." onSubmit={() => (!v.trim() ? s.setErr("Enter your email.") : s.send(async () => { const r = await call("/api/auth/ask", { email: v.trim() }); mail.to = v.trim(); setSent(r.mail ? "mail" : "owner") }))} foot={<><Button type="submit" disabled={s.busy}>Ask for a new password</Button>{code}</>}>
      <Card><Field label="Email"><Input id="email" type="email" autoComplete="username" autoCapitalize="none" value={v} onChange={(e) => { setV(e.target.value); s.setErr("") }} /></Field></Card><Err>{s.err}</Err>
    </Step>
  )
}
function Reset() {
  const [v, setV] = React.useState(mail.to), [c, setC] = React.useState(mail.reset), { w, why, fields } = useTwice(), [two, setTwo] = React.useState(false), [c2, setC2] = React.useState(""), s = useSend(), clear = () => s.setErr("")
  return (
    <Step icon={KeyRound} back="login" title="Choose a new password" sub="The link or code works once." onSubmit={() => (!v.trim() ? s.setErr("Enter your email.") : !c.trim() ? s.setErr("Enter your reset code.") : why ? s.setErr(why) : two && c2.replace(/\W/g, "").length < 6 ? s.setErr("Enter the 6 digits, or a recovery code.") : s.send(async () => { const r = await call("/api/auth/reset", { email: v.trim(), code: c, password: w, remember: true, ...(two ? { code2: c2 } : {}) }); if (r.code2) return setTwo(true); Object.assign(mail, { to: "", reset: "" }) }))} foot={<Button type="submit" disabled={s.busy}>Save and log in</Button>}>
      <Card><Field label="Email"><Input id="email" type="email" autoComplete="username" autoCapitalize="none" value={v} onChange={(e) => { setV(e.target.value); clear() }} /></Field><Field label="Reset code"><Input id="reset" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={12} placeholder="XXXX-XXXX" className="text-lg font-semibold tracking-[2px] uppercase placeholder:font-normal" value={c} onChange={(e) => { setC(e.target.value); clear() }} /></Field></Card>
      <Card>{fields("New password", clear)}</Card>{two && <Second v={c2} set={(x) => { setC2(x); clear() }} />}<Err>{s.err}</Err>
    </Step>
  )
}
export const Tick = ({ on, set, title, text, icon: I, color, soft }: { icon?: LucideIcon; color?: string; soft?: string; on: boolean; set: (v: boolean) => void; title: string; text: string }) => (
  <label className="flex cursor-pointer items-start gap-3.5 rounded-3xl bg-card px-4.5 py-4" style={I ? { background: soft } : undefined}>{I ? <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full text-white" style={{ background: color }}><I size={20} strokeWidth={2} /></span> : null}<input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} className={cn("mt-0.5 size-5.5 shrink-0 accent-(--primary)", I && "order-last size-6")} /><span className="grid grow gap-0.5"><span className="font-semibold">{title}</span><span className="text-[15px] text-muted-foreground">{text}</span></span></label>
)

/** Name, date of birth and username: used in setup and in the profile. */
export function useProfile(m: Me) {
  const [y, mo, d] = (m.dob ?? "--").split("-"), [v, setV] = React.useState({ name: m.name ?? "", day: d, month: mo, year: y, username: m.username ?? "" }), [u, setU] = React.useState<{ ok: boolean; why: string } | null>(null), s = useSend()
  const name = v.username.trim().replace(/^@/, "")
  React.useEffect(() => {
    setU(null); if (!name || name === m.username) return
    let live = true; const t = setTimeout(() => call("/api/username?u=" + encodeURIComponent(name)).then((r) => live && setU(r)).catch(() => {}), 400)
    return () => { live = false; clearTimeout(t) }
  }, [name])
  const on = (k: keyof typeof v) => ({ value: v[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value }) })
  const part = (k: "day" | "month" | "year", t: string) => <label className="grid gap-1.5 text-sm text-muted-foreground">{t}<Input id={k} inputMode="numeric" autoComplete={"bday-" + k} maxLength={k === "year" ? 4 : 2} {...on(k)} /></label>
  return {
    ...s, save: (then?: () => void) => s.send(async () => { await call("/api/profile", { ...v, username: name }); then?.() }),
    fields: <>
      <Card><Field label="Name"><Input id="name" autoComplete="name" maxLength={60} {...on("name")} /></Field></Card>
      <Card><fieldset className="min-w-0"><legend className="mb-2.5 text-[15px] font-semibold">Date of birth</legend><div className="grid grid-cols-[1fr_1fr_1.4fr] gap-2.5">{part("day", "Day")}{part("month", "Month")}{part("year", "Year")}</div></fieldset><Quiet>You must be 18 or older. Your age also sets your starting heart-rate zones.</Quiet></Card>
      <Card><Field label="Username"><span className="relative block"><span aria-hidden className="absolute top-3 left-3.5 text-muted-foreground">@</span><Input id="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" maxLength={20} className="pl-8" {...on("username")} /></span></Field>
        <p role="status" className={cn("flex items-center gap-1.5 text-[15px]", u?.ok ? "font-semibold text-good-foreground" : "text-muted-foreground")}>{u?.ok ? <><Check aria-hidden className="size-5" />@{name} is free</> : u?.why || "3 to 20 letters, numbers or underscores. Only you see it for now."}</p></Card></>,
  }
}
export function DeleteAccount({ open, close }: { open: boolean; close: () => void }) {
  const m = useMe(), [word, setWord] = React.useState(""), s = useSend(), name = m?.username ?? m?.email ?? ""
  return (
    <Sheet open={open} onClose={close} title="Delete your account?"><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); if (word.trim().replace(/^@/, "").toLowerCase() !== name.toLowerCase()) return s.setErr("That does not match your username."); s.send(async () => { await call("/api/delete", { confirm: word }); setMe(null) }) }}>
      <p>Your account and all your data are deleted at once, and you are signed out everywhere. This cannot be undone. The last traces, kept against faults, are gone within 30 days.</p>
      <Field label={`Type ${name} to confirm`}><Input id="confirm" autoCapitalize="none" autoCorrect="off" autoComplete="off" value={word} onChange={(e) => setWord(e.target.value)} /></Field><Err>{s.err}</Err>
      <Button type="submit" disabled={s.busy} className="bg-(--stress) hover:bg-(--stress)/90">Delete my account</Button><Button variant="secondary" onClick={close}>Keep my account</Button></form></Sheet>
  )
}
function About() {
  const m = useMe()!, p = useProfile(m)
  return <Step icon={Smile} n={3} title="Nice to meet you" sub="A few details, so the app fits you." onSubmit={() => p.save(() => go("consent"))} foot={<><Button type="submit" disabled={p.busy}>Continue</Button><SignOut /></>}>{p.fields}<Err>{p.err}</Err></Step>
}
const SignOut = () => <Button variant="ghost" onClick={() => call("/api/auth/out", {}).catch(() => {}).then(() => setMe(null))}>Use a different email</Button>
export function PrivacyLink({ of = "privacy" }: { of?: "privacy" | "terms" }) {
  const [open, setOpen] = React.useState(false), name = of === "terms" ? "terms of use" : "privacy policy"
  return <><button type="button" className="flex min-h-11 w-fit items-center text-[15px] font-semibold text-link" onClick={() => setOpen(true)}>Read the {name}</button>
    <Sheet open={open} onClose={() => setOpen(false)} title={`${APP} ${name}`}><div className="policy" dangerouslySetInnerHTML={{ __html: of === "terms" ? terms : policy }} /><Button className="mt-5 w-full" variant="secondary" onClick={() => setOpen(false)}>Close</Button></Sheet></>
}
/** Never ticked in advance. The server refuses an account without it and stores the version and the time. */
const Confirm = ({ on, set }: { on: boolean; set: (v: boolean) => void }) => <Card className="gap-1"><label className="flex cursor-pointer items-start gap-3.5"><input id="policy" type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} className="mt-0.5 size-5.5 shrink-0 accent-(--primary)" /><span className="font-semibold">I accept the terms of use, and I have read the privacy policy</span></label><div className="grid pl-9"><PrivacyLink of="terms" /><PrivacyLink /></div></Card>
function Policy() {
  const [ok, setOk] = React.useState(false), s = useSend()
  return <Step icon={ShieldCheck} title="New terms and privacy policy" sub="Read the new versions and confirm to go on." onSubmit={() => (ok ? s.send(() => call("/api/policy", { confirm: true })) : s.setErr("Confirm the terms of use and the privacy policy."))} foot={<Button type="submit" disabled={s.busy}>Continue</Button>}><Confirm on={ok} set={setOk} /><Err>{s.err}</Err></Step>
}
function Consent() {
  const m = useMe()!, [a, setA] = React.useState(m.health), [b, setB] = React.useState(m.ai), [bye, setBye] = React.useState(false), s = useSend()
  return (
    <Step icon={ShieldCheck} n={4} back="about" title="Your data, your choice" sub="Change it or delete everything whenever you like." foot={<><Button type="submit" disabled={s.busy}>Continue</Button><Button variant="ghost" onClick={() => setBye(true)}>Delete my account</Button><DeleteAccount open={bye} close={() => setBye(false)} /></>}
      onSubmit={() => (a ? s.send(async () => { await call("/api/consent", { health: true, ai: b }); await load(); go("body") }) : s.setErr(`${APP} cannot work without the first permission. If you do not want to give it, you can delete your account here. No health data has been collected.`))}>
      <Tick icon={HeartPulse} color="var(--hrv)" soft="var(--hrv-soft)" on={a} set={setA} title="Store and analyse my health data" text="Needed for the app to work: sleep, heart rate, HRV, stress, steps, height, weight, workouts, and the drinks and nicotine you log, plus what you tell us for your plan." />
      <Tick icon={Sparkles} color="var(--primary)" soft="var(--secondary)" on={b} set={setB} title="Use AI for coaching" text="Optional. Sends the values needed for an answer to Anthropic in the USA, without your name. On Sundays it also sends your new insights and how your plan went. Your drinks and nicotine are never sent. Without it you still get stats, goals and basic insights." />
      <Err>{s.err}</Err>
      <Card className="gap-3"><h2 className="text-[17px]">What we never do</h2><ul className="grid gap-2.5 text-[15px]">{([[Ban, "Sell your data"], [EyeOff, "Show it to other members"], [Sparkles, "Use it to train AI models"]] as const).map(([I, x]) => <li key={x} className="flex items-center gap-3"><I aria-hidden className="size-5 shrink-0 text-muted-foreground" />{x}</li>)}</ul></Card>
    </Step>
  )
}

/** Asked only after consent, because these are health data. */
function Body() {
  const m = useMe()!, st = useStore(), [v, setV] = React.useState({ cm: st.height ? String(st.height) : "", kg: String(st.weights.find((x) => x.date === key(new Date()))?.kg ?? "") }), [err, setErr] = React.useState("")
  const read_ = (x: string) => parseFloat(x.replace(",", ".")), cm = Math.round(read_(v.cm)), kg = Math.round(read_(v.kg) * 10) / 10, okH = cm >= 120 && cm <= 230, okW = kg >= 30 && kg <= 350, b = okH && okW ? bmi(kg, cm) : 0
  const on = (k: "cm" | "kg") => (e: React.ChangeEvent<HTMLInputElement>) => { setV({ ...v, [k]: e.target.value }); setErr("") }
  return (
    <Step icon={Ruler} n={5} back="consent" title="Your height and weight" sub="Two numbers, and we work out your BMI." foot={<><Button type="submit">Continue</Button><Button variant="ghost" onClick={() => go("goal")}>Skip for now</Button></>}
      onSubmit={() => { if (!okH) return setErr("Enter your height in centimetres, for example 175."); if (!okW) return setErr("Enter your weight in kilograms, for example 72.5."); if (cm !== st.height) save("height", cm); setWeight(key(new Date()), kg, true); go("goal") }}>
      <Card className="grid-cols-2"><Field label="Height, in cm"><Input id="b-cm" inputMode="numeric" autoComplete="off" placeholder="175" value={v.cm} onChange={on("cm")} /></Field><Field label="Weight, in kg"><Input id="b-kg" inputMode="decimal" autoComplete="off" placeholder="72.5" value={v.kg} onChange={on("kg")} /></Field></Card>
      <div role="status">{b > 0 && <Card className="gap-1.5"><div className="flex items-baseline justify-between"><span className="flex items-center gap-1.5 font-semibold">Your BMI<Tip id="bmi" /></span><span className="text-[34px] leading-none font-semibold">{b.toFixed(1)}</span></div>{(m.age ?? 0) >= 20 ? <><p>{words(b)}</p><Quiet>For {cm} cm, healthy is {healthy(cm)[0].toFixed(1)} to {healthy(cm)[1].toFixed(1)} kg. BMI is a rough guide: it cannot tell muscle from fat and does not fit pregnancy.</Quiet></> : <Quiet>The usual adult ranges start at age 20, so no range is shown.</Quiet>}</Card>}</div>
      <Err>{err}</Err>
      <Quiet className="px-1.5">Other members never see this. You can change it, or take weight off the Today screen, in the settings.</Quiet>
    </Step>
  )
}
const LOOK: Record<string, [LucideIcon, string, string]> = { fit: [Dumbbell, "var(--move)", "var(--move-soft)"], event: [Flag, "var(--move)", "var(--move-soft)"], recover: [Moon, "var(--rest)", "var(--rest-soft)"], data: [ChartLine, "var(--primary)", "var(--secondary)"] }
export const AIMS: [string, string, string][] = [["fit", "Get fitter", "A steady mix of your sports"], ["event", "Prepare for an event", "A race, a long hike or a swim distance"], ["recover", "Recover and sleep better", "Lighter training, more focus on rest"], ["data", "Understand my data", "Insights first, with a light plan"]]
export const GoalTiles = ({ g, set }: { g: string; set: (k: string) => void }) => <div role="radiogroup" aria-label="Your goal" className="grid grid-cols-2 gap-3">{AIMS.map(([k, x, d]) => { const [I, c, soft] = LOOK[k], on = g === k; return <label key={k} className={cn("relative flex min-h-42 cursor-pointer flex-col rounded-3xl border-[3px] p-4 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-link", on ? "border-link" : "border-transparent")} style={{ background: soft }}><input type="radio" name="goal" checked={on} onChange={() => set(k)} className="sr-only" /><span aria-hidden className={cn("grid size-11 place-items-center rounded-full", c === "var(--move)" ? "text-[#2e1c00]" : "text-white")} style={{ background: c }}><I size={22} strokeWidth={2} /></span>{on && <span aria-hidden className="absolute top-3.5 right-3.5 grid size-7 place-items-center rounded-full bg-primary text-white"><Check className="size-4.5" strokeWidth={3} /></span>}<span className="mt-auto pt-3 text-[17px] leading-tight font-semibold">{x}</span><span className="mt-1 text-sm leading-snug text-muted-foreground">{d}</span></label> })}</div>
const pickd = { goal: "", event: "", sports: null as string[] | null, days: 4, limit: 60, around: "" }  // answers, kept while you go back and forth
function Goal() {
  const [g, setG] = React.useState(pickd.goal || get().goal || ""), [e, setE] = React.useState(pickd.event || get().event || ""), [err, setErr] = React.useState("")
  return (
    <Step icon={Target} n={6} back="body" title="What would you like most?" sub="This shapes your first plan. You can change it any time." foot={<Button type="submit">Continue</Button>}
      onSubmit={() => { if (!g) return setErr("Pick one to continue."); pickd.goal = g; pickd.event = g === "event" ? e.trim() : ""; go("sports") }}>
      <GoalTiles g={g} set={(k) => { setG(k); setErr("") }} />
      {g === "event" && <Card><Field label="Which event, and when?" ><Input id="event" maxLength={160} placeholder="For example: 10 km race in May" value={e} onChange={(x) => setE(x.target.value)} /></Field></Card>}
      <Err>{err}</Err>
    </Step>
  )
}
export const Four = ({ label, value, set, options, unit }: { label: string; value: number; set: (n: number) => void; options: number[]; unit?: string }) => <div className="grid gap-2.5"><span className="text-[15px] font-semibold">{label}</span><Choice label={label} className="grid grid-cols-4 gap-2 [&>button]:px-1" value={String(value)} onChange={(x) => set(+x)} options={options.map((n) => [String(n), unit ? `${n} ${unit}` : String(n)])} /></div>
function Sports() {
  const o = get(), [v, setV] = React.useState({ sports: pickd.sports ?? (o.goal ? o.sports : [] as string[]), days: pickd.days, limit: pickd.limit, around: pickd.around || o.around || "" }), s = useSend()
  const next = () => (!v.sports.length ? s.setErr("Pick at least one sport.") : s.send(async () => {
    const a = { goal: pickd.goal || o.goal || "fit", event: pickd.event, ...v, around: v.around.trim() }
    Object.assign(pickd, a); if (demo) Object.entries(a).forEach(([k, x]) => save(k as "goal", x as string))
    await call("/api/onboard", { step: "goal", ...a }); await load(); go("plan")
  }))
  return (
    <Step icon={Dumbbell} n={7} back="goal" title="What do you enjoy?" sub="Pick as many as you like." onSubmit={next} foot={<Button type="submit" disabled={s.busy}>Continue</Button>}>
      <SportPicker empty value={v.sports} onChange={(sports) => setV({ ...v, sports })} />
      <Card className="gap-4"><Four label="Days a week" value={v.days} set={(days) => setV({ ...v, days })} options={[3, 4, 5, 6]} /><Four label="Longest session on a weekday" value={v.limit} set={(limit) => setV({ ...v, limit })} options={[30, 45, 60, 90]} unit="min" /></Card>
      <Card><Field label="Anything to plan around? (optional)"><Input id="around" maxLength={200} placeholder="For example: sore knee, no pool" value={v.around} onChange={(e) => setV({ ...v, around: e.target.value })} /></Field></Card>
      <Err>{s.err}</Err>
    </Step>
  )
}
function FirstPlan() {
  const st = useStore(), m = useMe()!, s = useSend(), list = starter()
  return (
    <Step icon={CalendarDays} n={8} back="sports" title="Your first week is ready" sub={m.ai ? "A simple start. Later the coach can write you a full plan from your own data." : "A simple start, made from your answers. You can edit it as you go."} onSubmit={() => s.send(async () => { await call("/api/onboard", { step: "plan" }); go("watch") })}
      foot={<><Button type="submit" disabled={s.busy}>Looks good</Button><Button asChild variant="ghost"><a href="#sports">Change my answers</a></Button></>}>
      {list.map((x) => <Row key={x.day} sport={x.sport} over={weekday(addDays(monday(), x.day))} title={x.title} sub={`${dur(x.minutes)}, ${x.level}`} />)}
      {st.around && <p className="rounded-2xl bg-secondary px-4 py-3 text-[15px] text-secondary-foreground">Because of your note “{st.around}”, this week is all easy. It cannot avoid a specific sport or movement by itself, so skip anything that hurts.{m.ai ? " A plan written by the coach will use your note." : ""}</p>}
      <Err>{s.err}</Err>
      <Quiet className="px-1.5">Training guidance only, not medical advice. If you have an injury or a health condition, check with a doctor first.</Quiet>
    </Step>
  )
}

/** Reads the export on the phone and sends only the numbers the app uses. */
export function AddData({ done }: { done?: () => void }) {
  const [msg, setMsg] = React.useState(""), s = useSend(), [src, setSrc] = React.useState(EXPORTS[0]), li = [`Ask ${src.name} for your data export`, "You get an email with a download link, often within days", "Choose that file here. No need to unpack it"]
  const file = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = [...(e.target.files ?? [])]; e.target.value = ""; if (!f.length) return
    setMsg("Reading your file…")
    s.send(async () => {
      let r: Found
      try { r = await src.read(f) } catch { setMsg(""); throw new (class extends Error {})() }
      if (!r.days.length && !r.acts.length && !r.weights.length) { setMsg(""); return s.setErr("No health data or workouts were found in that file. Choose the ZIP file from the download link.") }
      const N = 400, parts = Math.max(Math.ceil(r.days.length / N), Math.ceil(r.acts.length / N), Math.ceil(r.weights.length / N))
      for (let i = 0; i < parts; i++) { setMsg(`Adding your data, ${Math.round((i / parts) * 100)}%…`); await call("/api/import", { days: r.days.slice(i * N, i * N + N), acts: r.acts.slice(i * N, i * N + N), weights: r.weights.slice(i * N, i * N + N), last: i === parts - 1 }) }
      if (!demo) { await call("/api/me"); await load() }
      if (!demo) setTimeout(refresh, 20000)                       // the first insights follow shortly
      setMsg(`Added ${num(r.days.length)} days${r.weights.length ? "," : " and"} ${num(r.acts.length)} workouts${r.weights.length ? ` and ${num(r.weights.length)} weights` : ""}.${demo ? " The preview read your file in this browser only, and keeps showing the sample data." : ""}`); done?.()
    })
  }
  return (
    <>
      {EXPORTS.length > 1 && <Card><h2 className="text-lg">Where is your data now?</h2><div className="flex flex-wrap gap-2">{EXPORTS.map((x) => <Button key={x.id} size="sm" variant={x === src ? "default" : "secondary"} aria-pressed={x === src} onClick={() => setSrc(x)}>{x.name}</Button>)}</div></Card>}
      <Card><ol className="grid gap-3.5">{li.map((t, i) => <li key={i} className="flex gap-3.5"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-secondary text-[15px] font-semibold text-secondary-foreground">{i + 1}</span><span className="pt-0.5">{t}</span></li>)}</ol>
        <Button asChild variant="secondary"><a href={src.page} target="_blank" rel="noreferrer">Open the export page<ExternalLink aria-hidden className="size-4.5" /></a></Button>
        <label className={cn("relative inline-flex min-h-12 cursor-pointer items-center justify-center rounded-full bg-secondary px-5 font-semibold text-secondary-foreground focus-within:outline-3 focus-within:outline-link", s.busy && "opacity-60")}>Choose my file<input id="export" type="file" multiple disabled={s.busy} accept=".zip,.json,.csv" onChange={file} className="absolute size-px opacity-0" /></label>
        <p role="status" className="text-[15px] empty:hidden">{s.err ? "" : msg}</p><Err>{s.err && s.err.startsWith("Something") ? "That file could not be read. Choose the ZIP file from the download link." : s.err}</Err></Card>
      <Quiet className="px-1.5">On that site, this is under {src.where}. {EXPORTS.length === 1 ? `Files from ${src.name} are the only ones PanaFit can read so far. ` : ""}The file is read on your device. Only sleep, heart, stress, steps, weight and workouts are added to your account.</Quiet>
    </>
  )
}
type Link = { service: string; last: number; back: string; done: boolean; bad: boolean; busy: boolean; next?: number } | null
/** What the server says when somebody comes back from the login at their tracker's company without a connection. */
const NOT: Record<string, string> = {
  denied: "Nothing was connected, because you said no. You can try again at any time.", late: "That took too long, or it started in another window. Try again.",
  login: "Log in here first, then connect. On an iPhone, do it in Safari and not from the home screen.", scope: "PanaFit was not allowed to read your activity, so nothing is connected. Try again, and allow everything on the list.",
  account: "This account has no health data for us yet. Open your tracker's phone app, log in with the same account, accept its consents, and try again.", down: "The other side could not be reached, or did not accept the connection. Try again in a few minutes.",
  full: "All places for this tracker are taken at the moment. Write to us, and we ask for more.",
}
const Steps = ({ list }: { list: string[] }) => <ol className="grid gap-3.5">{list.map((t, i) => <li key={i} className="flex gap-3.5"><span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-secondary text-[15px] font-semibold text-secondary-foreground">{i + 1}</span><span className="pt-0.5">{t}</span></li>)}</ol>
const Warn = ({ children }: { children: React.ReactNode }) => <p role="alert" className="rounded-2xl bg-alert px-4 py-3 text-[15px]">{children}</p>
/** Where the login is, what to do, and what somebody should know before they say yes. */
const HOW: Record<string, { at: string; title: string; first?: string; steps: string[]; note?: string }> = {
  fitbit: { at: "Google", title: "Fitbit or Pixel Watch", steps: ["Open the Google Health app (it was called Fitbit) and check that your tracker syncs there", "Tap the button below and choose the same Google account", "Google says that it has not checked this app, because PanaFit is a small beta. Open Advanced and go on to PanaFit", "Tick every box, so that sleep and heart rate come too"] },
  galaxy: { at: "Google", title: "Galaxy", first: "Samsung keeps your data on your phone. It gets here through Google's free Google Health app, so your data is then at Google too. This works with Android phones only.",
    steps: ["Get the free Google Health app on your Android phone and log in with your Google account", "In Samsung Health, open Settings and turn on both: the consent to process health and wellness data, and Health Connect", "In the Google Health app, connect Health Connect and allow it to read your data", "Tap the button below and choose the same Google account. Google says that it has not checked this app, because PanaFit is a small beta. Open Advanced and go on to PanaFit, then tick every box"],
    note: "Samsung does not pass on HRV and resting heart rate, so training readiness stays empty." },
  polar: { at: "Polar", title: "Polar", steps: ["Check that your watch syncs with the Polar Flow app", "Tap the button below and log in with your Polar account", "Allow PanaFit to read your data"], note: "Polar gives us one year of days, and the last four weeks of nights and workouts." },
  withings: { at: "Withings", title: "Withings", first: "Withings does not allow its data to go to an AI. If you connect it, the AI coach and the AI insights stay off for you. Everything else works.",
    steps: ["Check that your watch or scale syncs with the Withings app", "Tap the button below and log in with your Withings account", "Allow everything on the list"], note: "The AI stays off as long as data from Withings is here, also after you disconnect. A Withings account made after 12 October 2026 needs a paid Withings+ plan for this." },
}
/** Choose a tracker, connect it, and see how it is doing. Every service in the same way. Brands are named only here, where people look for their own. */
export function Trackers() {
  const m = useMe()!, open = openTrackers(m), [l, setL] = React.useState<Link | undefined>(undefined), [pick, setPick] = React.useState(""), [k, setK] = React.useState(""), [again, setAgain] = React.useState(false), [sure, setSure] = React.useState(false), eager = React.useRef(0), s = useSend(), loading = !!l && !l.bad && (!l.last || !l.done), mark = l ? l.last + l.back : ""
  const look = () => call("/api/tracker").then((r) => setL(r.link)).catch(() => {}), able = open.length > 0 || m.watch
  React.useEffect(() => { if (able) look(); else setL(null) }, [able])
  React.useEffect(() => { if (!l || l.bad || (l.last && l.done && !l.busy && Date.now() > eager.current)) return; const t = setInterval(look, 3000); return () => clearInterval(t) }, [l])
  React.useEffect(() => { if (mark && !demo && m.step === "ready") load().catch(() => {}); if (l?.bad && !m.trackerBad) call("/api/me").catch(() => {}) }, [mark, l?.bad])
  const send = (b: object) => s.send(async () => { const r = await call("/api/tracker", b); if (r.go) { location.assign(r.go); return } eager.current = Date.now() + 12e3; setL(r.link); setK(""); setAgain(false); setSure(false); setPick("") })
  if (l === undefined) return null
  const at = (x: number) => new Date(x * 1000).toLocaleString("en-GB", { ...(key(new Date(x * 1000)) === key(new Date()) ? {} : { day: "numeric", month: "short" }), hour: "2-digit", minute: "2-digit" })
  const now = SERVICES.find((x) => x.id === l?.service), name = trackerName(l?.service)
  if (l && !l.bad && !again) return (
    <Card>{returned.why === "part" && <Warn>Connected, but not everything was allowed, so some numbers are missing. To add them, disconnect and connect again.</Warn>}
      <div className="flex items-center gap-3"><span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-white"><WatchIcon size={20} /></span><div className="min-w-0 grow"><h2 className="text-lg">{name} is connected</h2><p role="status" className="text-[15px] text-muted-foreground">{!l.last ? l.next ? `${name} does not answer at the moment. PanaFit tries again by itself.` : "Reading your last days…" : loading ? `Up to date. Loading older days, back to ${dayMonth(parseDay(l.back))} ${l.back.slice(0, 4)}` : `Last checked ${at(l.last)}`}</p></div></div>
      <Quiet>New data arrives by itself about every hour, and when you open the app. Your watch has to sync with its phone app first.{l.service === "galaxy" && " For a Galaxy, open the Google Health app now and then too, because the data passes through it."}</Quiet><Err>{s.err}</Err>
      {sure ? <><p className="text-[15px]">{l.service === "garmin" ? "PanaFit then forgets your key. The data you already have stays. Delete the key at Garmin too." : `PanaFit then gives its access back to ${HOW[l.service]?.at ?? name}. The data you already have stays.`}</p><div className="grid grid-cols-2 gap-3"><Button disabled={s.busy} onClick={() => send({ off: true })}>Disconnect</Button><Button type="button" variant="secondary" onClick={() => setSure(false)}>Keep it</Button></div></>
        : <div className="grid grid-cols-2 gap-3"><Button type="button" variant="secondary" disabled={s.busy || l.busy} onClick={() => send({ sync: true })}>Sync now</Button><Button type="button" variant="ghost" onClick={() => setSure(true)}>Disconnect</Button></div>}</Card>
  )
  const on = SERVICES.find((x) => x.id === (pick || (l?.bad ? l.service : ""))), shown = SERVICES.filter((x) => x.id === "garmin" || open.includes(x.id)), last = open.includes("garmin") ? "" : "The beta is for people with a Garmin. It can connect as soon as Garmin has approved PanaFit. Until then you can type in your sleep, weight and drinks."      // the other services are built, and appear only once the owner opens them
  return (
    <>
      {NOT[returned.why] && !pick && <Warn>{NOT[returned.why]}</Warn>}
      {l?.bad && now && <Warn>{now.id === "garmin" ? "Garmin no longer accepts your key. It may have expired." : `${HOW[now.id]?.at ?? now.name} no longer lets PanaFit read your ${now.name} data. Connect again to go on.`} Your data is still here.</Warn>}
      <ul className="grid gap-px overflow-hidden rounded-3xl" aria-label="Trackers">{shown.map((x) => {
        const can = open.includes(x.id), body = <><span className="min-w-0 grow text-left"><span className="block font-semibold">{x.name}</span><span className="block text-[15px] text-muted-foreground">{x.about}</span></span>{can ? <ChevronRight aria-hidden className={cn("size-5 shrink-0 text-muted-foreground transition-transform", on?.id === x.id && "rotate-90")} /> : <span className="shrink-0 text-[15px] text-muted-foreground">Waits for approval</span>}</>
        return <li key={x.id} className="bg-card">{can ? <button type="button" aria-expanded={on?.id === x.id} onClick={() => { setPick(on?.id === x.id ? "" : x.id); s.setErr("") }} className="flex min-h-16 w-full items-center gap-3 px-4.5 py-2.5 focus-visible:-outline-offset-3">{body}</button> : <div className="flex min-h-16 items-center gap-3 px-4.5 py-2.5">{body}</div>}</li>
      })}</ul>
      {on && open.includes(on.id) && (on.id === "garmin" ? <Card><h2 className="text-lg">Connect your Garmin</h2>
        <Steps list={["Open Garmin's key page and log in to your Garmin account", "Choose Create Key. Let it expire after one year, and copy it. Garmin shows it only once", "Paste it here"]} />
        <Button asChild variant="secondary"><a href="https://connect.garmin.com/app/settings/personalApiToken" target="_blank" rel="noreferrer">Open Garmin's key page<ExternalLink aria-hidden className="size-4.5" /></a></Button>
        <Field label="Your Garmin key"><Input id="tracker-key" type="password" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={4000} value={k} onChange={(e) => { setK(e.target.value); s.setErr("") }} /></Field><Err>{s.err}</Err>
        <Button type="button" disabled={s.busy} onClick={() => (k.trim() ? send({ service: "garmin", key: k.trim() }) : s.setErr("Paste your key first."))}>{s.busy ? "Checking the key…" : "Connect"}</Button>
        <Quiet>Only you, the owner, see this. Garmin gives this key for your own data and your own use, so members cannot connect this way. PanaFit stores it encrypted and never shows it again.</Quiet></Card>
        : <Card><h2 className="text-lg">Connect your {HOW[on.id]!.title}</h2>
          {HOW[on.id]!.first && <p className="text-[15px]">{HOW[on.id]!.first}</p>}
          <Steps list={HOW[on.id]!.steps} /><Err>{s.err}</Err>
          <Button type="button" disabled={s.busy} onClick={() => send({ service: on.id })}>Log in with {HOW[on.id]!.at}</Button>
          <Quiet>PanaFit can only read your activity, sleep, heart rate and weight. It cannot change anything, and it never sees your {HOW[on.id]!.at} password.{HOW[on.id]!.note && " " + HOW[on.id]!.note}</Quiet></Card>)}
      {last && !on && <Quiet className="px-1.5">{last}</Quiet>}
    </>
  )
}
function Watch() {
  const s = useSend(), end = () => s.send(async () => { await call("/api/onboard", { step: "done" }); await load(); go("today") })
  return (
    <Step icon={WatchIcon} n={9} back="plan" title="Connect your tracker" sub="Your sleep, steps, heart rate and workouts then arrive by themselves. You can also do it later." onSubmit={end} foot={<Button type="submit" disabled={s.busy}>Open the app</Button>}>
      <Trackers />
      <Err>{s.err}</Err>
    </Step>
  )
}

const ORDER = ["about", "consent", "body", "goal", "sports", "plan", "watch"], MAX: Record<Me["step"], number> = { policy: -1, about: 0, consent: 1, goal: 4, plan: 5, watch: 6, ready: 6 }
const START: Record<Me["step"], string> = { policy: "policy", about: "about", consent: "consent", goal: "body", plan: "plan", watch: "watch", ready: "watch" }
export function Setup() {
  const m = useMe(), [h, setH] = React.useState(location.hash.slice(1))
  React.useEffect(() => { const f = () => setH(location.hash.slice(1)); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f) }, [])
  React.useEffect(() => { const x = /^invite-([\w-]+)$/.exec(h); if (x) { mail.invite = x[1].toUpperCase().replace(/^(.{4})-?(.{4})$/, "$1-$2"); history.replaceState(null, "", "#welcome"); setH("welcome") }
    const z = /^place-([0-9a-f]{40})$/.exec(h); if (z) { mail.place = z[1]; history.replaceState(null, "", "#welcome"); setH("welcome") }
    const y = /^reset-([\w-]+)$/.exec(h); if (y) { mail.reset = y[1].toUpperCase(); history.replaceState(null, "", "#reset"); setH("reset") } }, [h])
  if (!m) return h === "create" ? <Create /> : h === "code" ? (mail.to && mail.ask ? <MailCode /> : <Create />) : h === "wait" ? (mail.to ? <WaitCode /> : <Create />) : h === "password" ? (mail.to && (mail.pin || (mail.invite && !mail.ask)) ? <Password /> : <Create />) : h === "login" ? <Login /> : h === "forgot" ? <Forgot /> : h === "reset" ? <Reset key={mail.reset} /> : /^reset-/.test(h) ? null : <Welcome />
  const i = ORDER.indexOf(h), at = i >= 0 && i <= MAX[m.step] ? h : START[m.step]
  return ({ about: <About key="a" />, consent: <Consent key="b" />, body: <Body key="h" />, goal: <Goal key="d" />, sports: <Sports key="e" />, plan: <FirstPlan key="f" />, watch: <Watch key="g" />, policy: <Policy key="p" /> } as Record<string, React.ReactElement>)[at]
}
export const inSetup = () => !who() || who()!.step !== "ready"
