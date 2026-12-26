import * as React from "react"
import { Flower2, Music, Sailboat, Snowflake, Target, Timer, Trophy, Volleyball, Waves, Wind, Bike, ChevronLeft, Dumbbell, Footprints, Mountain, StretchHorizontal, Activity, Check } from "lucide-react"
import { Note, Top, type Head } from "@/components/head"
import { about } from "@/lib/sports"
import { Tip } from "@/components/ui/tip"
import { cn, clamp } from "@/lib/utils"

type P = React.ComponentProps<"section">
export const Card = ({ className, ...p }: P) => <section className={cn("grid gap-3.5 rounded-3xl bg-card p-5", className)} {...p} />
export const H2 = ({ className, ...p }: React.ComponentProps<"h2">) => <h2 className={cn("text-lg", className)} {...p} />
export const Quiet = ({ className, ...p }: React.ComponentProps<"p">) => <p className={cn("text-sm text-muted-foreground", className)} {...p} />
export function Page({ title, sub, back, tip, head, children }: { title: string; tip?: string; sub?: React.ReactNode; back?: [string, string]; head?: Head; children: React.ReactNode }) {
  const note = React.useContext(Note), said = note && <p role="status" className="px-1.5 text-sm text-muted-foreground">{note}</p>
  if (head) return <div><Top title={title} tip={tip} back={back} head={head} /><div className="relative -mx-4 -mt-7.5 grid gap-3.5 rounded-t-[30px] bg-background px-4 pt-5.5">{said}{children}</div></div>
  return (
    <div className="grid gap-3.5">
      {said}
      <header className="relative px-1.5 pb-1">
        {back && <a href={"#" + back[0]} className="-ml-1.5 flex min-h-11 w-fit items-center gap-0.5 pr-3 font-semibold text-link"><ChevronLeft aria-hidden className="size-5" />{back[1]}</a>}
        <h1 className="text-[30px] leading-[1.15] wrap-anywhere">{title}{tip && <Tip id={tip} className="-my-3 ml-0" />}</h1>
        {sub && <p className="mt-1 text-[15px] text-muted-foreground">{sub}</p>}
      </header>
      {children}
    </div>
  )
}

const line = { fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round" } as const
const Svg = (p: React.ComponentProps<"svg">) => <svg viewBox="0 0 24 24" width={24} height={24} aria-hidden {...line} {...p} />
const Swim = () => <Svg><circle cx="17" cy="7.5" r="2" /><path d="M4 14l5-5 3.5 3.5M9 9l4-3M3 18c1.5 1.2 3 1.2 4.5 0s3-1.2 4.5 0 3 1.2 4.5 0 3-1.2 4.500 0" /></Svg>
const Run = () => <Svg><circle cx="15" cy="4.5" r="2" /><path d="M14 8l-4 5 4 2v6M10 13l-3 4H3M8 9l6-1 3 4h3" /></Svg>
const Paddle = () => <Svg><path d="M19 3L5 21M17 3.500c2-1.500 4 .5 2.500 2.500l-2 2-2.500-2.500zM3 18.500l2-2 2.500 2.500-2 2c-2 1.500-4-.5-2.500-2.500z" /></Svg>
const Racket = () => <Svg><ellipse cx="14.500" cy="8.500" rx="5" ry="6" transform="rotate(40 14.5 8.5)" /><path d="M10.500 13.500L4 20M12 5l6 6M10.500 8.500l5 5" /></Svg>
const ICON: Record<string, React.ComponentType<any>> = {
  Swim: Swim, Run: Run, SUP: Paddle, Kayak: Paddle, Walk: Footprints,
  Cycle: Bike, Hike: Mountain, Strength: Dumbbell, Mobility: StretchHorizontal, "Hand cycle": Bike, Sail: Sailboat, Dance: Music, Breathwork: Wind, Archery: Target, Climb: Mountain, Other: Activity,
}
/** Sports without their own picture use one for their group. */
const GROUP: Record<string, React.ComponentType<any>> = {
  "On foot and wheels": Trophy, Water: Waves, Gym: Timer, "Mind and body": Flower2,
  "Racket sports": Racket, "Team sports": Volleyball, Winter: Snowflake, Outdoor: Mountain,
}
export const iconOf = (n: string) => ICON[n] ?? GROUP[about(n)?.group ?? ""] ?? ICON.Other
export function SportIcon({ sport, small }: { sport: string; small?: boolean }) {
  const I = iconOf(sport)
  return <span className={cn("grid size-12 shrink-0 place-items-center rounded-2xl bg-(--move) text-[#2e1c00]", small && "size-10 rounded-full")}><I size={small ? 21 : 24} strokeWidth={1.9} aria-hidden /></span>
}
export const Row = ({ sport, over, title, sub, right, className }: { sport: string; over?: string; title: string; sub: string; right?: React.ReactNode; className?: string }) => (
  <div className={cn("flex items-center gap-3.5 rounded-3xl bg-card px-4 py-4", className)}>
    <SportIcon sport={sport} />
    <div className="min-w-0 grow">{over && <div className="text-[13px] text-muted-foreground">{over}</div>}<div className="text-lg leading-snug font-semibold wrap-anywhere">{title}</div><div className="text-sm text-muted-foreground">{sub}</div></div>
    {right}
  </div>
)
export const Done = () => <span className="flex items-center gap-1 text-sm font-semibold text-link"><Check aria-hidden className="size-5" />Done</span>
export const Meter = ({ value, className, bar, style }: { value: number; className?: string; bar?: string; style?: React.CSSProperties }) => <div style={style} className={cn("h-2.5 overflow-hidden rounded-full bg-activity-tint", className)}><div className={cn("h-full rounded-full bg-activity", bar)} style={{ width: `${clamp(value, 0, 1) * 100}%` }} /></div>
export const Area2 = ({ area }: { area: string }) => <span className={cn("rounded-xl px-2.5 py-1 text-[13px] font-semibold", area === "Health" ? "bg-(--rest-soft)" : "bg-(--move-soft)")}>{area}</span>
export const KV = ({ v, k }: { v: React.ReactNode; k: string }) => <div><div className="text-2xl leading-tight font-semibold">{v}</div><div className="text-sm text-muted-foreground">{k}</div></div>
