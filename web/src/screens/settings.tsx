import * as React from "react"
import { Ban, Check, ChevronRight, Dumbbell, FileUp, KeyRound, LayoutGrid, Mail, PartyPopper, Pencil, Ruler, Send, ShieldCheck, Sparkles, SunMoon, Target, Users, Watch as WatchIcon, type LucideIcon } from "lucide-react"
import { Card, H2, Page, Quiet } from "@/components/kit"
import { Dot, Switch } from "@/components/arrange"
import { last } from "@/lib/body"
import { GoalsEdit, goalName } from "./goals"
import { TodayEdit, cardOrder, cardsShown } from "./today"
import { Choice } from "@/components/ui/toggle-group"
import { SportPicker } from "@/components/sport-picker"
import { Button } from "@/components/ui/button"
import { Field, Input, NativeSelect } from "@/components/ui/field"
import { Sheet } from "@/components/ui/drawer"
import { APP, call, demo, say, setMe, useMe } from "@/lib/account"
import { goalKeys, load, save, useStore } from "@/lib/store"
import { HELP } from "@/lib/links"
import { trackerName } from "@/lib/sources"
import { SOURCE, VERSION, VERSIONS, readNews, unread } from "@/lib/news"
import { longDate, parseDay } from "@/lib/utils"
import { HeightField } from "./weight"
import { AIMS, AddData, Four, GoalTiles, Trackers, DeleteAccount, Err, Secret, PrivacyLink, usePin, useProfile, useSend, useTwice } from "./setup"

const Go = ({ href, title, sub }: { href: string; title: string; sub: string }) => <a href={href} className="flex items-center gap-3 rounded-3xl bg-card px-5 py-4"><span className="min-w-0 grow"><span className="block font-semibold">{title}</span><span className="block text-[15px] text-muted-foreground wrap-anywhere">{sub}</span></span><ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" /></a>
/** A group of settings: each row shows what it is set to now and opens a short page. */
const Group = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="grid gap-2"><h2 className="px-1.5 pt-2 text-[15px] text-muted-foreground">{title}</h2><div className="divide-y overflow-hidden rounded-3xl bg-card">{children}</div></section>
const Line = ({ icon, color, dark, title, sub, href, badge, children }: { icon: LucideIcon; color: string; dark?: boolean; title: string; sub?: string; href?: string; badge?: string; children?: React.ReactNode }) => { const b = <><Dot icon={icon} color={color} dark={dark} size={38} /><span className="min-w-0 grow"><span className="block font-semibold">{title}</span>{sub && <span className="block text-[15px] leading-snug text-muted-foreground wrap-anywhere">{sub}</span>}</span>{badge && <span className="shrink-0 rounded-full bg-primary px-2.5 text-[13px] leading-6 font-semibold text-white">{badge}</span>}{href && <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />}</>, c = "flex min-h-17 items-center gap-3.5 px-4 py-3"; return href ? <a href={href} className={c}>{b}</a> : <div className="px-4 pb-4"><div className="flex min-h-15 items-center gap-3.5">{b}</div>{children}</div> }
const names = (l: string[]) => (l.length > 3 ? `${l.slice(0, 2).join(", ")} and ${l.length - 2} more` : l.join(", ") || "None yet")

export function Profile() {
  const m = useMe()!, st = useStore(), s = useSend(), [open, setOpen] = React.useState(false), w = last(st.weights), off = cardOrder().length - cardsShown().length
  return (
    <Page title="Settings" back={["today", "Today"]}>
      <button type="button" onClick={() => setOpen(true)} aria-label="Change your details" className="flex items-center gap-4 rounded-3xl bg-card px-4 py-4 text-left"><span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-primary text-2xl font-semibold text-white">{m.name?.[0]?.toUpperCase()}</span><span className="min-w-0 grow"><span className="block text-xl font-semibold wrap-anywhere">{m.name}</span><span className="block text-sm text-muted-foreground wrap-anywhere">@{m.username}, {m.email}</span></span><Pencil aria-hidden className="size-5 shrink-0 text-link" /></button>

      <Group title="Your training">
        <Line href="#set-training" icon={Dumbbell} color="var(--primary)" title="Goal, sports and week" sub={`${AIMS.find((a) => a[0] === (st.goal || "fit"))![1]}, ${st.sports.length} sport${st.sports.length === 1 ? "" : "s"}, ${st.days} days a week`} />
        <Line href="#set-goals" icon={Target} color="var(--primary)" title="Daily and weekly goals" sub={names(goalKeys().map(goalName))} />
        <Line href="#set-body" icon={Ruler} color="var(--primary)" title="Body" sub={[st.height ? `${st.height} cm` : "", w ? `${w.kg.toFixed(1)} kg` : ""].filter(Boolean).join(", ") || "Height, weight and heart rate"} />
      </Group>
      <Group title="The app">
        <Line href="#set-today" icon={LayoutGrid} color="var(--primary)" title="Today screen" sub={off ? `${off} switched off` : "Order and choose your cards"} />
        <Line icon={SunMoon} color="var(--primary)" title="Appearance" sub="Auto follows your phone"><Choice label="Appearance" className="grid grid-cols-3 gap-2 [&>button]:px-1" value={st.theme || "auto"} onChange={(v) => save("theme", v === "auto" ? "" : v)} options={[["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]]} /></Line>
        <Line href="#set-news" icon={PartyPopper} color="var(--primary)" title="What's new" sub={`Version ${VERSION}`} badge={unread() ? "New" : ""} />
      </Group>
      {m.invites != null && <Group title="The beta">
        <Line href="#set-invite" icon={Send} color="var(--primary)" title="Invite friends" sub={m.invites ? `${m.invites} ${m.invites === 1 ? "invite" : "invites"} left` : "See your invites"} />
      </Group>}
      <Group title="Connections">
        <Line href="#tracker" icon={WatchIcon} color="var(--primary)" title="Your tracker" sub={m.trackerBad ? `${trackerName(m.tracker)} has to be connected again` : m.watch ? `${trackerName(m.tracker)} is connected` : "Not connected yet"} />
        <Line href="#set-coach" icon={Sparkles} color="var(--primary)" title="AI coach" sub={m.aiShut ? `Off, because of ${m.aiShut}` : !m.ai ? "Off" : m.aiWeight ? "On, knows your weight goal" : "On"} />
      </Group>
      <Group title="Account">
        <Line href="#set-login" icon={KeyRound} color="var(--primary)" title="Password and devices" sub="Change it, or sign out everywhere" />
        {m.mail && <Line href="#set-mail" icon={Mail} color="var(--primary)" title="Emails" sub={m.news ? "Important ones and news" : "Only important ones"} />}
        <Line href="#set-privacy" icon={ShieldCheck} color="var(--primary)" title="Privacy and your data" sub="Policy, download, delete account" />
      </Group>
      {m.owner && <Group title="Only for you, the owner">
        <Line href={demo ? ADMIN : "/admin"} icon={Users} color="var(--foreground)" title="Administration" sub="Members, invite codes, statistics, versions" />
        <Line href="#add" icon={FileUp} color="var(--foreground)" title="Import a data file" sub={m.history ? "Added. You can add a newer file" : "Test with your own data until trackers can connect"} />
      </Group>}
      <Err>{s.err}</Err>
      <Button variant="secondary" onClick={() => s.send(async () => { await call("/api/auth/out", { all: false }); setMe(null) })}>Sign out</Button>
      <Quiet className="px-1.5 text-center">Questions? <a href={`mailto:${HELP}`} className="font-semibold text-link">{HELP}</a></Quiet>
      <Quiet className="px-1.5 text-center">Free, open source and without profit. <a href={SOURCE} target="_blank" rel="noreferrer" className="font-semibold text-link">See the source code</a></Quiet>
      <Sheet open={open} onClose={() => setOpen(false)} title="Your details">{open && <Details close={() => setOpen(false)} />}</Sheet>
    </Page>
  )
}
const up: [string, string] = ["profile", "Settings"], ADMIN = "https://claude.ai/artifact/2zk5QTb6ZoURDw6mZeRVes"      // the preview has its own page with made-up members
const Auto = () => <Quiet className="px-1.5">Changes are saved as you make them.</Quiet>
function Training() {
  const st = useStore(), [v, setV] = React.useState({ around: st.around, event: st.event })
  const text = (k: "around" | "event") => ({ value: v[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value }), onBlur: () => v[k].trim() !== st[k] && save(k, v[k].trim()) })
  return (
    <Page title="Goal, sports and week" sub={st.plan ? "Used for your next plan. Your current plan stays as it is." : "Your starter plan follows these choices."} back={up}>
      <H2 className="px-1.5 pt-1">What you want most</H2><GoalTiles g={st.goal || "fit"} set={(k) => save("goal", k)} />
      {st.goal === "event" && <Card><Field label="Which event, and when?"><Input id="event" maxLength={160} {...text("event")} /></Field></Card>}
      <H2 className="px-1.5 pt-3">Your sports</H2><SportPicker value={st.sports} onChange={(x) => save("sports", x)} />
      <H2 className="px-1.5 pt-1">Your week</H2>
      <Card className="gap-4"><Four label="Days a week" value={st.days} set={(n) => save("days", n)} options={[3, 4, 5, 6]} /><Four label="Longest session on a weekday" value={st.limit} set={(n) => save("limit", n)} options={[30, 45, 60, 90]} unit="min" /></Card>
      <Card><Field label="Anything to plan around?"><Input id="note" maxLength={200} placeholder="For example: sore knee, no pool" {...text("around")} /></Field></Card><Auto />
    </Page>
  )
}
function BodyPage() {
  const m = useMe()!, st = useStore(), [v, setV] = React.useState(st.maxhr ? String(st.maxhr) : ""), guess = Math.round(208 - 0.7 * (m.age ?? 40)), w = last(st.weights)
  const heart = () => { const n = Math.round(+v); if (!v.trim()) save("maxhr", 0); else if (n >= 100 && n <= 230) save("maxhr", n); else setV(st.maxhr ? String(st.maxhr) : "") }
  return (
    <Page title="Body" back={up}>
      <Card><HeightField key={st.height} /><Quiet>Used for your BMI.</Quiet></Card>
      <Go href="#weight" title="Weight" sub={w ? `${w.kg.toFixed(1)} kg. Trend, BMI and goal weight` : "Add your first weight"} />
      <Card><Field label="Maximum heart rate"><Input id="maxhr" type="number" inputMode="numeric" min={100} max={230} placeholder={`${guess}, estimated from your age`} value={v} onChange={(e) => setV(e.target.value)} onBlur={heart} /></Field><Quiet>Sets your heart-rate zones. Leave it empty if you do not know it.</Quiet></Card><Auto />
    </Page>
  )
}
const Toggle = ({ on, set, title, text }: { on: boolean; set: (v: boolean) => void; title: string; text: string }) => <div className="flex items-start gap-3 rounded-3xl bg-card py-3.5 pr-3 pl-5"><div className="grow pt-1.5"><div className="font-semibold">{title}</div><p className="mt-0.5 text-[15px] text-muted-foreground">{text}</p></div><Switch on={on} set={set} label={title} /></div>
function CoachPage() {
  const m = useMe()!, s = useSend()
  return (
    <Page title="AI coach" sub="You decide what the coach may use." back={up}>
      {m.aiShut && <p className="rounded-2xl bg-alert px-4 py-3 text-[15px]">{m.aiShut} does not allow its data to go to an AI. As long as data from {m.aiShut} is here, nothing is sent, whatever you choose below.</p>}
      <Toggle on={m.ai} set={(ai) => s.send(async () => { await call("/api/consent", { ai }); await load() })} title="Use AI for coaching" text="Sends the values needed for an answer to Anthropic in the USA, without your name. On Sundays it also sends your new insights and how your plan went. When off, nothing is sent." />
      {m.ai && <Toggle on={!!m.aiPatterns} set={(aiPatterns) => s.send(() => call("/api/consent", { aiPatterns }))} title="Look for patterns every week" text="Every Sunday the AI gets half of your daily values from the last six months: sleep, heart, stress, steps and workouts. It can find patterns the app does not check itself." />}
      {m.ai && <Toggle on={m.aiWeight} set={(aiWeight) => s.send(() => call("/api/consent", { aiWeight }))} title="Let the coach use my weight goal" text="Adds your weight, goal and recent change, rounded. Still without your name, height or exact age." />}
      <Err>{s.err}</Err>
      <Card className="gap-2.5"><H2>Never sent</H2><ul className="grid gap-2 text-[15px]">{["Your name, username and email", "What you drink, nicotine and your Health Score", "Names and places of your workouts"].map((x) => <li key={x} className="flex items-center gap-2.5"><Ban aria-hidden className="size-4.5 shrink-0 text-muted-foreground" />{x}</li>)}</ul></Card>
    </Page>
  )
}
/** For members who joined before emails were on, and for the owner: only a confirmed address can get a link for a new password. */
function ConfirmEmail({ close }: { close: () => void }) {
  const { pin, s, fields, More } = usePin(() => call("/api/email", {}))
  return <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); if (pin.length < 6) return s.setErr("Enter the 6 digits from the email."); s.send(async () => { await call("/api/email", { pin }); close() }) }}>{fields}<Button type="submit" disabled={s.busy}>Confirm</Button>{More}</form>
}
function LoginPage() {
  const m = useMe(), [mail, setMail] = React.useState(false), [two, setTwo] = React.useState(false)
  const s = useSend(), [open, setOpen] = React.useState(false)
  return (
    <Page title="Password and devices" back={up}>
      <Card><div><H2>Password</H2><Quiet className="mt-1">Changing it signs out your other devices.</Quiet></div><Button variant="secondary" onClick={() => setOpen(true)}>Change my password</Button></Card>
      <Card><div><H2>Second login step</H2><Quiet className="mt-1">{m?.two ? `On. When you log in, ${APP} also asks for a code from your authenticator app. You have ${m.twoLeft} recovery ${m.twoLeft === 1 ? "code" : "codes"} left.` : "Off. With it, a stolen password alone is not enough to see your health data. You need an authenticator app, for example the password app of your phone."}</Quiet></div><Button variant={m?.two ? "secondary" : "default"} onClick={() => setTwo(true)}>{m?.two ? "Change or switch off" : "Switch it on"}</Button></Card>
      {m?.mail && !m.emailOk && <Card><div><H2>Confirm your email</H2><Quiet className="mt-1">Then you can choose a new password yourself if you ever forget it. We send a code to {m.email}.</Quiet></div><Button variant="secondary" disabled={s.busy} onClick={() => s.send(async () => { await call("/api/email", {}); setMail(true) })}>Send me a code</Button></Card>}
      <Card><div><H2>Devices</H2><Quiet className="mt-1">Lost a phone, or used a shared one? This signs you out everywhere, here too.</Quiet></div><Button variant="secondary" onClick={() => s.send(async () => { await call("/api/auth/out", { all: true }); setMe(null) })}>Sign out on all devices</Button></Card>
      <Err>{s.err}</Err>
      <Sheet open={open} onClose={() => setOpen(false)} title="Change your password">{open && <NewPassword close={() => setOpen(false)} />}</Sheet>
      <Sheet open={two} onClose={() => setTwo(false)} title="Second login step">{two && <TwoStep close={() => setTwo(false)} />}</Sheet>
      <Sheet open={mail} onClose={() => setMail(false)} title="Check your email">{mail && <ConfirmEmail close={() => setMail(false)} />}</Sheet>
    </Page>
  )
}
/** The password, then the app, then the recovery codes, which are shown once. */
function TwoStep({ close }: { close: () => void }) {
  const [on] = React.useState(!!useMe()?.two), [pw, setPw] = React.useState(""), [got, setGot] = React.useState<{ secret: string; link: string } | null>(null), [c, setC] = React.useState(""), [codes, setCodes] = React.useState<string[] | null>(null), [off, setOff] = React.useState(false), [copied, setCopied] = React.useState(""), s = useSend()
  const copy = async (t: string, k: string) => { try { await navigator.clipboard.writeText(t); setCopied(k) } catch { setCopied("no") } }
  if (off) return <div className="grid gap-4"><p>The second step is off. Remove PanaFit from your authenticator app too.</p><Button onClick={close}>Done</Button></div>
  if (codes) return <div className="grid gap-4"><p><b className="font-semibold">The second step is on.</b> Keep these recovery codes in a safe place, not only on this phone. Each works once, when you cannot use your app.</p><ul className="grid grid-cols-2 gap-2 rounded-2xl bg-secondary p-4 text-center text-lg font-semibold tracking-[1px] text-secondary-foreground">{codes.map((x) => <li key={x}>{x}</li>)}</ul>{copied && <p role="status" className="text-[15px]">{copied === "no" ? "Copying did not work here. Write them down instead." : "Copied."}</p>}<Button variant="secondary" onClick={() => copy(codes.join("\n"), "codes")}>Copy the codes</Button><Button onClick={close}>I saved them</Button></div>
  if (got) return <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (c.length < 6) return s.setErr("Enter the 6 digits from your app."); s.send(async () => { const r = await call("/api/two", { code: c }); setCodes(r.codes ?? []) }) }}>
    <p>Add PanaFit to your authenticator app. On this phone, the button opens it. On another one, type the key.</p><Button asChild variant="secondary"><a href={got.link}>Open my authenticator app</a></Button>
    <div className="grid gap-2 rounded-2xl bg-secondary p-4 text-secondary-foreground"><p id="two-key" className="text-lg font-semibold tracking-[1px] wrap-anywhere">{got.secret.match(/.{4}/g)!.join(" ")}</p><button type="button" className="min-h-11 w-fit font-semibold text-link" onClick={() => copy(got.secret, "key")}>{copied === "key" ? "Copied" : copied === "no" ? "Copying did not work here" : "Copy the key"}</button></div>
    <Field label="Code from your app"><Input id="two-code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="000000" className="text-center text-2xl font-semibold tracking-[8px] placeholder:font-normal" value={c} onChange={(e) => { setC(e.target.value.replace(/\D/g, "").slice(0, 6)); s.setErr("") }} /></Field><Err>{s.err}</Err><Button type="submit" disabled={s.busy}>Switch it on</Button></form>
  return <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (!pw) return s.setErr("Enter your password."); s.send(async () => { setGot(await call("/api/two", { password: pw })) }) }}>
    <p>{on ? "Set it up again, for example on a new phone, or switch it off." : "First your password, to be sure that it is you."}</p><Secret id="two-pw" label="Your password" value={pw} set={(x) => { setPw(x); s.setErr("") }} /><Err>{s.err}</Err><Button type="submit" disabled={s.busy}>{on ? "Set it up again" : "Continue"}</Button>
    {on && <Button type="button" variant="secondary" disabled={s.busy} onClick={() => (pw ? s.send(async () => { await call("/api/two", { password: pw, off: true }); setOff(true) }) : s.setErr("Enter your password."))}>Switch it off</Button>}</form>
}
function PrivacyPage() {
  const s = useSend(), [open, setOpen] = React.useState<"" | "delete" | "withdraw">(""), close = () => { setOpen(""); s.setErr("") }
  return (
    <Page title="Privacy and your data" sub="Other members never see your data." back={up}>
      <Card className="gap-1"><H2>Policy and terms</H2><Quiet>What is stored, why, and who else is involved.</Quiet><PrivacyLink /><PrivacyLink of="terms" /></Card>
      <Card><div><H2>Your data</H2><Quiet className="mt-1">{demo ? "In the real app you can download all your data here." : "Everything in one file: days, workouts, weights, drinks, nicotine and settings."}</Quiet></div>{!demo && <Button asChild variant="secondary"><a href="/api/export" download>Download my data</a></Button>}</Card>
      <Card><div><H2>Permission for health data</H2><Quiet className="mt-1">Taking it back deletes your health data, plans and insights. Your account stays.</Quiet></div><Button variant="secondary" onClick={() => setOpen("withdraw")}>Take back my permission</Button></Card>
      <Card><div><H2>Delete account</H2><Quiet className="mt-1">Removes your account and everything in it, for good.</Quiet></div><Button variant="ghost" className="border border-heart/50 text-heart" onClick={() => setOpen("delete")}>Delete my account</Button></Card>
      <Sheet open={open === "withdraw"} onClose={close} title="Take back your permission?"><div className="grid gap-4"><p>All your health data, plans and insights are deleted at once. Your account stays, and you can give permission again later.</p><Err>{s.err}</Err>
        <Button disabled={s.busy} onClick={() => s.send(async () => { await call("/api/consent", { health: false }); location.hash = "consent"; location.reload() })}>Delete my health data</Button><Button variant="secondary" onClick={close}>Keep my data</Button></div></Sheet>
      <DeleteAccount open={open === "delete"} close={close} />
    </Page>
  )
}
type Invite = { used?: boolean; code?: string; made: number; until?: number }
const dayOf = (t: number) => new Date(t * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long" })
const ORIGIN = demo ? "https://panafit.panalabs.xyz" : location.origin
/** Personal links to pass on. The member sends them, so PanaFit never asks for the address of somebody who is not a member. */
function InvitePage() {
  const [d, setD] = React.useState<{ most: number; left: number; days: number; closed: string; list: Invite[] } | null>(null), [told, setTold] = React.useState(""), [drop, setDrop] = React.useState<Invite | null>(null), s = useSend()
  React.useEffect(() => { call("/api/invites").then(setD).catch((e) => s.setErr(say(e))) }, [])
  const link = (x: Invite) => `${ORIGIN}/#invite-${x.code}`, open = d?.list.filter((x) => !x.used) ?? [], used = d?.list.filter((x) => x.used) ?? []
  const text = (x: Invite) => `Try ${APP} with me: it turns the data of a fitness tracker into a plan for the day. It is free and in a closed beta. This link is only for you, and works until ${dayOf(x.until!)}:`
  const copy = async (x: Invite) => { try { await navigator.clipboard.writeText(link(x)); setTold("Link copied") } catch { setTold(`Copying did not work here. The code is ${x.code}`) } }
  const share = async (x: Invite) => { if (!navigator.share) return copy(x); try { await navigator.share({ text: text(x), url: link(x) }) } catch (e) { if ((e as Error).name !== "AbortError") await copy(x) } }
  return (
    <Page title="Invite friends" sub={`${APP} is in a closed beta. You decide who gets one of your places.`} back={up}>
      {d && <Card><div className="flex items-baseline gap-2"><span className="text-[40px] leading-none font-semibold">{d.left}</span><span className="text-muted-foreground">of {d.most} {d.most === 1 ? "invite" : "invites"} left</span></div>
        {d.closed ? <p>{d.closed === "full" ? "The beta is full at the moment. Try again later." : `${APP} is not taking new members at the moment.`}</p> : !d.most ? <p>Members cannot invite at the moment.</p> : !d.left ? <p>{open.length ? "All your invites are out. If a link is not used, you get it back." : "You used all your invites. Thank you!"}</p> : null}
        {!d.closed && d.left > 0 && <Button disabled={s.busy} onClick={() => s.send(async () => { setTold(""); setD(await call("/api/invites", { make: true })) })}>Create an invite link</Button>}</Card>}
      <Err>{s.err}</Err><p role="status" className="px-1.5 text-[15px] font-semibold empty:hidden">{told}</p>
      {open.map((x) => <Card key={x.code}><div><H2>Ready to send</H2><p className="mt-1 text-[15px] wrap-anywhere text-muted-foreground">{link(x)}</p><Quiet className="mt-1">For one person, until {dayOf(x.until!)}</Quiet></div>
        <div className="grid grid-cols-2 gap-3"><Button aria-label={`Share the link ${x.code}`} onClick={() => share(x)}>Share</Button><Button variant="secondary" aria-label={`Copy the link ${x.code}`} onClick={() => copy(x)}>Copy link</Button></div>
        <button type="button" className="min-h-11 w-fit font-semibold text-link" aria-label={`Cancel the invite ${x.code}`} onClick={() => setDrop(x)}>Cancel this invite</button></Card>)}
      {used.length > 0 && <Card className="gap-2"><H2>Used</H2><ul className="grid gap-2">{used.map((x, i) => <li key={i} className="flex items-center gap-2.5"><Check aria-hidden className="size-5 shrink-0 text-link" />Invite from {dayOf(x.made)}</li>)}</ul></Card>}
      <Card className="gap-2.5"><H2>Good to know</H2><ul className="grid list-disc gap-1.5 pl-5 text-[15px]">{[`A link works once, for ${d?.days ?? 14} days. If nobody uses it, you get the invite back.`, "Send it only to adults you know. Do not post it in public.", "A link does not hold a place. When the beta is full, your friend has to wait.", "You see that a link was used, not by whom. Neither of you sees the other's data.", `${APP} notes who invited whom, and the owner can see it.`].map((x) => <li key={x}>{x}</li>)}</ul></Card>
      <Sheet open={!!drop} onClose={() => setDrop(null)} title="Cancel this invite?">{drop && <div className="grid gap-4"><p>The link stops working at once, and you get the invite back.</p><Err>{s.err}</Err><Button disabled={s.busy} onClick={() => s.send(async () => { setD(await call("/api/invites", { drop: drop.code })); setTold("The invite is cancelled"); setDrop(null) })}>Cancel the invite</Button><Button variant="secondary" onClick={() => setDrop(null)}>Keep it</Button></div>}</Sheet>
    </Page>
  )
}
/** Which emails come, in plain words. News is off until somebody wants it. */
function MailPage() {
  const m = useMe()!, s = useSend()
  return (
    <Page title="Emails" sub={`To ${m.email}`} back={up}>
      <Toggle on={!!m.news} set={(on) => s.send(() => call("/api/news", { on }))} title="News about PanaFit" text="What is new in the app, now and then. Each email has a link to stop." />
      <Err>{s.err}</Err>
      {m.news && !m.emailOk && <p className="rounded-2xl bg-alert px-4 py-3 text-[15px]">Your address is not confirmed yet, so no news can come. <a href="#set-login" className="font-semibold text-link">Confirm it</a></p>}
      <Card className="gap-2.5"><H2>Always</H2><ul className="grid list-disc gap-1.5 pl-5 text-[15px]">{["Codes and links that you ask for", "What you have to know: a longer break, a security problem, new terms", "A warning before an unused account is deleted"].map((x) => <li key={x}>{x}</li>)}</ul></Card>
      <Quiet className="px-1.5">No advertising, no pictures that report back, and we do not see whether you open an email.</Quiet>
    </Page>
  )
}
/** From the link in an email, also without being logged in. A click is needed, because some mail programs open links by themselves. */
export function NewsOff({ code }: { code: string }) {
  const s = useSend(), [ok, setOk] = React.useState(false)
  return <main className="mx-auto grid min-h-dvh max-w-[480px] content-center gap-4 px-5"><h1 className="text-[30px] leading-tight">{ok ? "You get no more news" : "Stop news from PanaFit?"}</h1><p>{ok ? "You can switch it on again in the settings of the app. Your account stays as it is." : "You then get only emails that you have to know about, such as a code you asked for."}</p><Err>{s.err}</Err>
    {ok ? <Button onClick={() => { location.hash = "today"; location.reload() }}>Open PanaFit</Button> : <Button disabled={s.busy} onClick={() => s.send(async () => { await call("/api/news-off?t=" + code, {}); setOk(true) })}>Stop the news</Button>}</main>
}
export const SettingsPage = ({ id }: { id: string }) => (id === "invite" ? <InvitePage /> : id === "mail" ? <MailPage /> : id === "training" ? <Training /> : id === "body" ? <BodyPage /> : id === "coach" ? <CoachPage /> : id === "news" ? <News /> : id === "login" ? <LoginPage /> : id === "privacy" ? <PrivacyPage /> : id === "today" ? <TodayEdit back={up} /> : id === "goals" ? <GoalsEdit back={up} /> : <Profile />)
function Details({ close }: { close: () => void }) {
  const p = useProfile(useMe()!)
  return <form className="grid gap-3.5" onSubmit={(e) => { e.preventDefault(); p.save(close) }}>{p.fields}<Err>{p.err}</Err><Button type="submit" disabled={p.busy}>Save</Button></form>
}
function NewPassword({ close }: { close: () => void }) {
  const [a, setA] = React.useState(""), { w, why, fields } = useTwice(), [ok, setOk] = React.useState(false), s = useSend()
  if (ok) return <div className="grid gap-4"><p>Your password is changed. Other devices are signed out.</p><Button onClick={close}>Done</Button></div>
  return <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (why) return s.setErr(why); s.send(async () => { await call("/api/password", { old: a, new: w }); setOk(true) }) }}><Secret id="old" label="Current password" value={a} set={setA} />{fields("New password", () => s.setErr(""))}<Err>{s.err}</Err><Button type="submit" disabled={s.busy || !a}>Save</Button></form>
}
/** There is no email, so the owner hands out reset codes. */
export const TrackerPage = () => <Page title="Connect your tracker" sub="Once connected, your sleep, steps, heart rate and workouts arrive by themselves." back={up}><Trackers /></Page>
/** Only for the owner, to test with real data until trackers can connect. */
/** Every version, newest first. The same list is on the owner's administration page. */
function News() {
  React.useEffect(readNews, [])
  return <Page title="What's new" sub={`You have version ${VERSION}.`} back={up}>{VERSIONS.map((v, i) => <Card key={v.version} className="gap-2.5"><div className="flex items-baseline justify-between gap-3"><H2>{v.title}</H2><span className="shrink-0 text-sm text-muted-foreground">{v.version}</span></div>{v.new.length ? <ul className="grid list-disc gap-1.5 pl-5">{v.new.map((x) => <li key={x}>{x}</li>)}</ul> : <p>Improvements behind the scenes.</p>}<Quiet>{!i && "This is the version you have. "}{longDate(parseDay(v.date))}</Quiet></Card>)}</Page>
}
export const Add = () => <Page title="Import a data file" sub="For testing with real data, until trackers can connect. Only you see this page." back={up}><AddData /></Page>
