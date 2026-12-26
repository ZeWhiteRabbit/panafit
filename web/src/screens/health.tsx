import * as React from "react"
import { ChevronDown, ChevronRight, Lightbulb } from "lucide-react"
import { Card, H2, Page, Quiet } from "@/components/kit"
import { HeadRing, type Head } from "@/components/head"
import { Tip } from "@/components/ui/tip"
import { Bars } from "@/components/ui/chart"
import { GROUPS, best, groupPoints, health, lift, word, type Health, type Part } from "@/lib/health"
import { useStore } from "@/lib/store"
import { TODAY, addDays, clamp, cn, dayMonth, num } from "@/lib/utils"
import { ScoreCard } from "./ready"
import { shift } from "./today"

const change = (now: Health, was: Health) => { if (now.score == null || was.score == null) return "Based on your last 7 days"; const d = now.score - was.score; return d ? `${d > 0 ? "Up" : "Down"} ${Math.abs(d)} from the week before` : "Same as the week before" }

/** The card on Today: one number for the last seven days. */
export function HealthCard({ ago, wide }: { ago: number; wide?: boolean }) {
  useStore(); const h = health(ago)
  return <ScoreCard href="#stat-health" title="Health Score" tip="health" soft wide={wide} picture={<div className="text-link"><HeadRing part={h.score == null ? null : h.score / 100} text={h.score == null ? "–" : String(h.score)} color="var(--primary)" card /></div>} says={h.score == null ? undefined : word(h.score)} why={h.score == null ? "Starts after 3 days of data" : change(h, health(ago + 7))} />
}
function head(ago: number): Head {
  const h = health(ago)
  return { tone: "app", name: "Health Score", tip: "health", value: h.score == null ? undefined : word(h.score), line: h.score == null ? "Starts after 3 days of data" : change(h, health(ago + 7)), part: h.score == null ? null : h.score / 100, text: h.score == null ? "–" : String(h.score) }
}

/** The same words as on Today. */
const TITLE: Record<string, string> = { Movement: "How you moved", Recovery: "How you rested", Intake: "What you had" }
const HREF: Record<string, string> = { active: "goals" }
function Row({ p, color }: { p: Part; color: string }) {
  const none = p.points == null, page = p.id !== "rhr", tip = ["active", "hrv", "rhr", "stress"].includes(p.id)
  return (
    <li className="relative flex border-b last:border-0 min-h-15 items-center gap-3 py-2.5">
      <span className="min-w-0 grow"><span className="flex items-baseline justify-between gap-2"><span className="flex items-center gap-1.5 font-semibold">{page ? <a href={"#" + (HREF[p.id] ?? "stat-" + p.id)} className="after:absolute after:inset-0">{p.name}</a> : p.name}{tip && <Tip id={p.id} />}</span>{!none && <span className="text-[15px] font-semibold">{p.points}<span className="sr-only"> of 100 points</span></span>}</span>
        <span className="block text-[15px] text-muted-foreground">{none ? p.none : p.value}</span>
        {!none && <span aria-hidden className="mt-1.5 block h-2 overflow-hidden rounded-full bg-secondary"><span className="block h-full rounded-full" style={{ width: `${clamp(p.points!, 2, 100)}%`, background: color }} /></span>}</span>
      {page ? <ChevronRight aria-hidden className="size-4.5 shrink-0 text-muted-foreground" /> : <span className="w-4.5 shrink-0" />}
    </li>
  )
}
export function HealthPage() {
  useStore(); const ago = Math.max(0, shift - 1), h = health(ago), top = h.score == null ? undefined : best(h), more = top ? lift(h, top) : 0
  const weeks = Array.from({ length: 12 }, (_, i) => { const n = 11 - i, a = ago + n * 7, to = addDays(TODAY, -a - 1); return { label: dayMonth(to), tip: `7 days to ${dayMonth(to)}`, a: health(a).score } })
  return (
    <Page title="Health Score" back={["today", "Today"]} head={head(ago)}>
      {h.score != null && <Card><dl className="grid grid-cols-4 gap-2.5 max-[359px]:grid-cols-2">{GROUPS.map((g) => { const n = groupPoints(h, g.name); return <div key={g.name}><dt className="text-[13px] text-muted-foreground">{g.name === "Recovery" ? "Rest" : g.name}</dt><dd className="mt-0.5 text-xl leading-none font-semibold">{n ?? "–"}</dd><span aria-hidden className="mt-2 block h-1.5 overflow-hidden rounded-full bg-secondary"><span className="block h-full rounded-full" style={{ width: `${n ?? 0}%`, background: g.color }} /></span></div> })}</dl></Card>}
      {top && more > 0 && <Card className="grid-cols-[auto_1fr] items-start"><span aria-hidden className="grid size-10 place-items-center rounded-full bg-primary text-white"><Lightbulb size={20} strokeWidth={2} /></span><div><H2>{top.name} would help most</H2><p className="mt-1 text-[15px]">{top.tip} It can add up to {num(more)} {more === 1 ? "point" : "points"}.</p></div></Card>}
      {GROUPS.map((g) => <Card key={g.name} className={cn("gap-1 pb-2", g.name === "Sleep" && "pt-2")}>{g.name !== "Sleep" && <H2 className="flex items-center gap-2.5"><span aria-hidden className="size-3 rounded-full" style={{ background: g.color }} />{TITLE[g.name] ?? g.name}</H2>}<ul>{h.parts.filter((p) => p.group === g.name).map((p) => <Row key={p.id} p={p} color={g.color} />)}</ul></Card>)}
      {weeks.filter((w) => w.a != null).length > 1 && <Card><H2>Last 12 weeks</H2><Bars data={weeks} label="Health Score, last 12 weeks" color="var(--primary)" fmt={num} max={100} every={2} /></Card>}
      <Card><details className="group"><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between [&::-webkit-details-marker]:hidden"><H2>How it works</H2><ChevronDown aria-hidden className="size-5 text-muted-foreground group-open:rotate-180" /></summary><div className="grid gap-2.5 pt-2 text-[15px]">
        <p>The score looks at your last 7 finished days. Training readiness is only about today, so the two can differ.</p>
        <p>Each part gets 0 to 100 points. Sleep and intensity minutes count most, then nicotine, steps, HRV and alcohol. Caffeine and water count a little.</p>
        <p>A part without data is left out and does not lower your score. A day counts as "without" only if you logged something else on it.</p>
        <p>80 and up is strong, 50 to 79 is fair, below 50 is low.</p>
        <p>Sleep, intensity minutes, smoking and vaping follow the American Heart Association's Life's Essential 8. Alcohol follows a study of 600,000 drinkers in The Lancet. Caffeine and water follow the European Food Safety Authority. How much each part counts is our own choice.</p></div></details></Card>
      <Quiet className="px-1.5">This is a guide to your habits, not a medical result. Your score is worked out on your phone and is never sent to the AI.</Quiet>
    </Page>
  )
}
