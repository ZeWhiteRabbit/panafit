import * as React from "react"
import { Eye, Send } from "lucide-react"
import { Card, H2, Quiet } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Choice } from "@/components/ui/toggle-group"
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/field"
import { Sheet } from "@/components/ui/drawer"
import { WHY, greeting, letterHtml, wrong } from "@/lib/letter"
import { HELP } from "@/lib/links"
import type { View } from "./admin"

type Act = (b: object, done?: string) => Promise<View | undefined>
type Draft = { kind: string; id: string; subject: string; text: string; label: string; link: string }
const EMPTY: Draft = { kind: "note", id: "", subject: "", text: "", label: "", link: "" }
let kept: Draft = EMPTY                                             // stays while the owner looks at another page
export const writeTo = (id: string) => { kept = { ...kept, kind: "one", id }; location.hash = "emails" }
const many = (n: number) => `${n} ${n === 1 ? "member" : "members"}`
const fresh = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("")

/** Writing to members: text in, the finished email beside it, a test to oneself, and only then the real thing. */
export function Letters({ v, act, busy, err, clear, date }: { v: View; act: Act; busy: boolean; err: string; clear: () => void; date: (t: number) => string }) {
  const [d, setD] = React.useState(kept), [sure, setSure] = React.useState(false), [bad, setBad] = React.useState(""), key = React.useRef(fresh())
  React.useEffect(() => { clear() }, [])
  const put = (x: Partial<Draft>) => { setD((o) => (kept = { ...o, ...x })); setBad(""); clear() }, on = (k: keyof Draft) => ({ value: d[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => put({ [k]: e.target.value }) })
  const can = v.members.filter((m) => !m.owner && m.email_ok && !m.paused), one = can.find((m) => m.id === d.id), n = d.kind === "one" ? (one ? 1 : 0) : v.readers[d.kind as "note" | "news"], without = v.members.filter((m) => !m.owner && !m.email_ok).length
  const html = letterHtml({ subject: d.subject, hello: greeting(d.kind === "one" ? one?.name ?? "Dana" : "Dana"), body: d.text || "Your message appears here.", ...(d.label && d.link ? { button: [d.label, d.link] } : {}), why: WHY[d.kind === "news" ? "news" : "note"], ...(d.kind === "news" ? { stop: v.url } : {}) }, HELP)
  const news = v.versions[0], body = { do: "letter", ...d, key: key.current }
  const check = () => { const w = wrong(d); setBad(w); return !w }
  const send = async () => { const r = await act(body); setSure(false); if (r?.mailed) { const { sent, failed } = r.mailed; key.current = fresh(); put({ subject: "", text: "", label: "", link: "" }); setDone(failed ? `Sent to ${many(sent)}. ${failed} did not go out. The debug log says why.` : `Sent to ${many(sent)}`) } }
  const [done, setDone] = React.useState("")
  if (!v.settings.mail) return <Card><H2>Emails are off</H2><p className="text-[15px]">Switch on Emails to members on the Overview page first.</p><Button asChild variant="secondary" size="sm" className="justify-self-start"><a href="#overview">Open Overview</a></Button></Card>
  return (
    <div className="grid items-start gap-3.5 md:grid-cols-2">
      <Card><H2>Write an email</H2>
        <form className="grid gap-3.5" noValidate onSubmit={(e) => { e.preventDefault(); setDone(""); if (check()) setSure(true) }}>
          <Choice label="What kind of email" className="grid grid-cols-3 gap-2 [&>button]:px-1" value={d.kind} onChange={(k) => put({ kind: k })} options={[["note", "Important"], ["news", "News"], ["one", "One member"]]} />
          <Quiet className="-mt-1">{d.kind === "note" ? `To every member (${v.readers.note} now). Only for what they have to know: a break, a security problem, new terms.` : d.kind === "news" ? `To members who asked for news (${v.readers.news} now). Each email has a link to stop.` : "Answers come to the support address."}</Quiet>
          {d.kind === "one" && <Field label="Member"><NativeSelect id="l-id" {...on("id")}><option value="">Choose a member</option>{can.map((m) => <option key={m.id} value={m.id}>{m.name ? `${m.name}, ${m.email}` : m.email}</option>)}</NativeSelect></Field>}
          <div className="flex flex-wrap items-center gap-2"><span className="text-[15px] text-muted-foreground">Start with</span>
            <Button size="sm" variant="secondary" onClick={() => put({ kind: d.kind === "one" ? "one" : "note", subject: "PanaFit takes a short break", text: "On Sunday evening PanaFit is closed for about an hour. We are updating it.\n\nYour data is safe, and there is nothing you have to do." })}>A break</Button>
            <Button size="sm" variant="secondary" onClick={() => put({ kind: d.kind === "one" ? "one" : "news", subject: `New in PanaFit: ${news.title}`, text: `PanaFit has a new version. This is what changed:\n\n${news.new.map((x) => "- " + x).join("\n")}`, label: "Open PanaFit", link: v.url + "/" })}>What is new</Button></div>
          <Field label="Subject"><Input id="l-subject" maxLength={120} autoComplete="off" {...on("subject")} /></Field>
          <Field label="Message"><Textarea id="l-text" className="min-h-48" maxLength={5000} {...on("text")} /></Field><Quiet className="-mt-2">It starts with “Hi” and the first name by itself. An empty line starts a new paragraph, and lines with “- ” become a list.</Quiet>
          <div className="grid grid-cols-2 gap-3"><Field label="Button (optional)"><Input id="l-label" maxLength={40} autoComplete="off" placeholder="Open PanaFit" {...on("label")} /></Field><Field label="Its link"><Input id="l-link" type="url" inputMode="url" autoCapitalize="none" autoComplete="off" placeholder="https://" {...on("link")} /></Field></div>
          <p role="alert" className="text-[15px] font-semibold text-(--heart) empty:hidden">{bad || err}</p><p role="status" className="text-[15px] font-semibold text-good-foreground empty:hidden">{done}</p>
          <div className="grid grid-cols-2 gap-3"><Button variant="secondary" disabled={busy} onClick={() => { setDone(""); if (check()) act({ ...body, test: true }, "The test is in your mailbox") }}>Send me a test</Button><Button type="submit" disabled={busy || !n}><Send aria-hidden className="size-4.5" />{d.kind === "one" ? "Send" : `Send to ${n}`}</Button></div>
          {!n && <Quiet>{d.kind === "one" ? "Choose a member first." : d.kind === "news" ? "Nobody has asked for news yet. Members find the switch in their settings, and when they create an account." : "No member can get emails yet. Only confirmed addresses do."}</Quiet>}
          {without > 0 && <Quiet>{many(without)} did not confirm their address and {without === 1 ? "gets" : "get"} nothing: it could belong to a stranger.</Quiet>}
        </form></Card>
      <div className="grid gap-3.5"><Card className="gap-3"><H2 className="flex items-center gap-2"><Eye aria-hidden className="size-5 text-link" />Preview</H2><p className="text-[15px] wrap-anywhere"><span className="text-muted-foreground">Subject: </span><b className="font-semibold">{d.subject || "Nothing yet"}</b></p><iframe title="Preview of the email" sandbox="" srcDoc={html} className="h-[560px] w-full rounded-2xl border bg-[#f4f4fb]" /></Card>
        <Card className="gap-1"><H2>Sent</H2>{v.letters.length ? <ul>{v.letters.map((x, i) => <li key={i} className="border-b py-3 last:border-0"><span className="block leading-snug font-semibold wrap-anywhere">{x.subject}</span><span className="block text-[15px] text-muted-foreground">{date(x.at)}, {x.kind === "news" ? "news" : x.kind === "one" ? "to one member" : "important"}, {x.kind === "one" ? (x.sent ? "sent" : "not sent") : `sent to ${x.sent}`}{x.failed > 0 && x.kind !== "one" && `, ${x.failed} failed`}</span></li>)}</ul> : <p className="text-[15px]">Nothing yet.</p>}<Quiet>Kept for a year, without a list of who got it.</Quiet></Card></div>
      <Sheet open={sure} onClose={() => setSure(false)} title={d.kind === "one" ? `Send to ${one?.name ?? one?.email ?? ""}?` : `Send to ${many(n)}?`}><div className="grid gap-4"><p><b className="font-semibold">{d.subject}</b></p><p className="text-[15px]">{d.kind === "note" ? "Everybody gets it, also those who do not want news. Is it really something they have to know?" : d.kind === "news" ? "It goes to those who asked for news." : "Only this member gets it."} An email cannot be taken back.</p><Button disabled={busy} onClick={send}>{busy ? "Sending…" : "Send it now"}</Button><Button variant="secondary" onClick={() => setSure(false)}>Not yet</Button></div></Sheet>
    </div>
  )
}
