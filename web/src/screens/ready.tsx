import * as React from "react"
import { Activity, Heart, HeartPulse, Moon, Zap } from "lucide-react"
import { Card, H2, Page, Quiet } from "@/components/kit"
import type { Head } from "@/components/head"
import { Tip } from "@/components/ui/tip"
import { Bars } from "@/components/ui/chart"
import { readiness, readyOn, useStore } from "@/lib/store"
import { personal } from "@/lib/account"
import { TODAY, addDays, clamp, cn, dayMonth, num, shortDate } from "@/lib/utils"

/** The limits the whole app uses, from the plan to the line at the top of Today. */
const ZONES = [["Train hard", "75 and up", "Your plan stays as it is.", "var(--zone-3)"], ["Go easy", "50 to 74", "A hard session becomes 30 easy minutes.", "var(--zone-2)"], ["Rest", "below 50", "A session becomes a rest day.", "var(--zone-1)"]] as const
const arc = (a: number, b: number) => { const p = (v: number) => `${(60 - 48 * Math.cos((Math.PI * v) / 100)).toFixed(2)} ${(60 - 48 * Math.sin((Math.PI * v) / 100)).toFixed(2)}`; return `M${p(a)}A48 48 0 0 1 ${p(b)}` }
const DIAL = [arc(0, 48.8), arc(51.2, 73.8), arc(76.2, 100)]

/** A half circle in three steps. The dot shows where today is. */
function Dial({ score, className }: { score: number | null; className?: string }) {
  const n = clamp(score ?? 0, 4, 96), x = 60 - 48 * Math.cos((Math.PI * n) / 100), y = 60 - 48 * Math.sin((Math.PI * n) / 100)
  return (
    <div className={cn("relative shrink-0", className)}><svg viewBox="0 0 120 68" className="block w-full" aria-hidden>{DIAL.map((d, i) => <path key={i} d={d} fill="none" stroke={`var(--zone-${i + 1})`} strokeWidth="13" />)}{score != null && <circle cx={x} cy={y} r="8" fill="var(--foreground)" stroke="var(--card)" strokeWidth="3" />}</svg>
      <span className="absolute inset-x-0 bottom-0 text-center text-[34px] leading-none font-semibold max-[359px]:text-[29px]">{score ?? "–"}</span></div>
  )
}
/** The two scores on Today sit side by side and share one shape: a number to look at, a word, and the reason. */
export function ScoreCard({ href, title, tip, wide, soft, picture, says, why }: { href: string; title: string; tip: string; wide?: boolean; soft?: boolean; picture: React.ReactNode; says?: string; why: string }) {
  return (
    <div className={cn("relative rounded-[28px] p-4", soft ? "bg-secondary" : "bg-card", wide ? "col-span-2 grid grid-cols-[1fr_auto] items-center gap-x-4" : "flex flex-col")}>
      <h3 className={cn("pr-5 text-[15px] leading-tight", !wide && "min-h-[2.5em]")}><a href={href} className="after:absolute after:inset-0 after:rounded-[28px]">{title}</a></h3>
      <div className={cn("grid min-h-23 place-items-center", wide ? "row-span-2 pr-6" : "my-2.5")}>{picture}</div>
      <p className="text-[15px] leading-snug text-muted-foreground">{says && <span className="block text-lg leading-tight font-semibold text-foreground">{says}</span>}<span className={says && "mt-1 block"}>{why}</span></p>
      <Tip id={tip} className="absolute top-2 -right-1 m-0 [&_svg]:size-4" />
    </div>
  )
}
export function ReadyCard({ wide }: { wide?: boolean }) {
  useStore(); const r = readiness()
  return <ScoreCard href="#stat-ready" title="Training readiness" tip="readiness" wide={wide} picture={<Dial score={r.score} className="w-31 max-[359px]:w-26" />} says={r.score == null ? undefined : readyHead().value} why={r.score == null ? r.one ? "Needs more than one signal of last night" : "Needs last night's sleep from your tracker" : r.why.split(":")[0].replace(/\.$/, "")} />
}
/** The same header on the coach, the insights and the page behind the card. */
export function readyHead(): Head {
  const { score: n, one } = readiness()
  return { tone: "app", name: "Training readiness", tip: "readiness", value: n == null ? undefined : n >= 75 ? "Ready" : n >= 50 ? "Take it easy" : "Rest", line: n == null ? one ? "One signal is not enough for a score" : "No sleep data for last night yet" : undefined, part: n == null ? null : n / 100, text: n == null ? "–" : String(n) }
}
const ICON = { Sleep: Moon, HRV: HeartPulse, "Body energy": Zap, "Resting heart rate": Heart, "Recent training": Activity } as Record<string, typeof Moon>
/** Whole points that add up to the score. Each one rounded by itself could make one more or less. */
function points(r: ReturnType<typeof readiness>): number[] {
  const exact = r.parts.map((p) => p.max * (p.share ?? 0)), out = exact.map(Math.floor)
  if (r.score == null || r.parts.some((p) => p.share == null)) return exact.map(Math.round)
  const order = exact.map((_, i) => i).sort((a, b) => exact[b] - out[b] - (exact[a] - out[a]))
  for (let i = 0, left = r.score - out.reduce((a, b) => a + b, 0); i < left && i < order.length; i++) out[order[i]]++
  return out
}
/** What each signal adds. A longer bar can give more points. */
export function Signals() {
  const r = readiness(), got = points(r), top = Math.max(...r.parts.map((p) => p.max))
  return <ul className="grid gap-4.5">{r.parts.map((p, i) => { const I = ICON[p.name], move = p.name === "Recent training", none = p.share == null; return (
    <li key={p.name} className="grid gap-2"><div className="flex items-center gap-2.5"><I aria-hidden size={20} strokeWidth={2} className="shrink-0" style={{ color: move ? "var(--move-line)" : "var(--rest)" }} /><span className="min-w-0 grow"><span className="block leading-tight font-semibold">{p.name}</span><span className="block text-sm text-muted-foreground">{none ? "No data" : p.value}</span></span>{!none && <span className="shrink-0 font-semibold">{got[i]} <span className="font-normal text-muted-foreground">of {p.max}</span></span>}</div>
      <div aria-hidden className="h-4 overflow-hidden rounded-full" style={{ width: `${(p.max / top) * 100}%`, background: move ? "var(--move-soft)" : "var(--rest-soft)" }}>{!none && <div className="h-full rounded-full" style={{ width: `${clamp(p.share!, 0.04, 1) * 100}%`, background: move ? "var(--move)" : "var(--rest)" }} />}</div></li>) })}</ul>
}
export const OWN = () => `This is PanaFit's own number, so it can differ from one your watch shows. It compares last night with your last 28 days, and your last week of training with the four before.${readiness().parts.some((p) => p.name === "Body energy") ? " Body energy counts with its highest level of the day, usually after sleep: 85 gives all its points, 25 or less none." : ""}${personal ? "" : " It is set once a day, after your sleep data arrives."}`
export function ReadyPage() {
  useStore(); const r = readiness(), on = r.score == null ? -1 : r.score >= 75 ? 0 : r.score >= 50 ? 1 : 2
  const days = Array.from({ length: 28 }, (_, i) => { const n = 27 - i, d = addDays(TODAY, -n); return { label: dayMonth(d), tip: shortDate(d), a: n ? readyOn(n) : r.score } }), known = days.filter((x) => x.a != null)
  return (
    <Page title="Training readiness" back={["today", "Today"]} head={readyHead()}>
      <Card><H2>{r.score == null ? "What it is made of" : r.why.split(":")[0].replace(/\.$/, "")}</H2><Signals />{r.score == null && <Quiet>{r.why}</Quiet>}</Card>
      <Card><H2>What it means for today</H2><ul className="grid gap-1.5">{ZONES.map(([name, range, text, c], i) => <li key={name} aria-current={i === on || undefined} className={cn("flex items-start gap-3 rounded-2xl px-3 py-2.5 -mx-1", i === on && "bg-secondary")}><span aria-hidden className="mt-1 size-4 shrink-0 rounded-[5px]" style={{ background: c }} /><span className="min-w-0 grow"><span className="flex items-baseline justify-between gap-2"><span className="font-semibold">{name}</span><span className="shrink-0 text-[15px] text-muted-foreground">{range}</span></span><span className="block text-[15px] text-muted-foreground">{text}</span></span></li>)}</ul></Card>
      {known.length > 6 && <Card><H2>Last 4 weeks</H2><Bars data={days} label="Training readiness, last 28 days" color="var(--primary)" fmt={num} max={100} goal={75} every={6} /><Quiet>Above the dashed line is ready for hard training. That was {known.filter((x) => x.a! >= 75).length} of {known.length} days.</Quiet></Card>}
      <Quiet className="px-1.5">{OWN()} Training guidance only, not medical advice.</Quiet>
    </Page>
  )
}
