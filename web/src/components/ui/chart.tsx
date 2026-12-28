import * as React from "react"
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

const tick = { fontSize: 13, fill: "var(--muted-foreground)" }
const short = (v: number) => (v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : String(Math.round(v)))

export type Point = { label: string; tip?: string; a: number | null; b?: number | null }
type Props = { data: Point[]; label: string; color: string; second?: string; height?: number; fmt: (v: number) => string; goal?: number; max?: number; names?: [string, string]; every?: number; close?: boolean }

function Tip({ active, payload, fmt, names }: any) {
  const p: Point | undefined = payload?.[0]?.payload
  if (!active || !p || p.a == null) return null
  return <div className="rounded-xl border bg-card px-3 py-2 text-sm shadow-sm"><div className="text-muted-foreground">{p.tip ?? p.label}</div>{p.b != null && names ? <><div>{names[0]}: <b>{fmt(p.a)}</b></div><div>{names[1]}: <b>{fmt(p.b)}</b></div></> : <b>{fmt(p.a)}</b>}</div>
}
const Frame = ({ label, height = 210, children }: { label: string; height?: number; children: React.ReactElement }) => <div role="img" aria-label={label} style={{ height }} className="-ml-1"><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>
const m = { top: 12, right: 4, bottom: 0, left: 0 }

/** Round numbers for the scale, so a label always sits exactly on its line. */
function scale(top: number): number[] {
  const raw = (top || 1) / 4, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => x >= raw * 0.999)!
  return Array.from({ length: Math.ceil(top / step - 0.001) + 1 || 2 }, (_, i) => +(i * step).toFixed(6))
}
/** The same for a scale that does not start at zero. */
function between(lo: number, hi: number): number[] {
  const raw = Math.max((hi - lo) / 4, 1), p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map((x) => x * p).find((x) => x >= raw * 0.999)!, from = Math.floor(lo / step), to = Math.max(Math.ceil(hi / step), from + 1)
  return Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step)
}
export function Bars({ data, label, color, second, height, fmt, goal, max, names, every }: Props) {
  const steps = scale(max ?? Math.max(goal ?? 0, ...data.map((d) => (d.a ?? 0) + (d.b ?? 0))))
  return (
    <Frame label={label} height={height}>
      <BarChart data={data} margin={m} barCategoryGap="18%">
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} interval={every ?? 0} height={26} />
        <YAxis width={40} tick={tick} tickLine={false} axisLine={false} tickFormatter={(v: number) => (Number.isInteger(v) ? short(v) : String(v))} ticks={steps} interval={0} domain={[0, steps[steps.length - 1]]} />
        <Tooltip content={<Tip fmt={fmt} names={names} />} cursor={{ fill: "var(--border)", opacity: 0.5 }} isAnimationActive={false} />
        <Bar dataKey="a" stackId="s" fill={color} radius={second ? 0 : [5, 5, 0, 0]} isAnimationActive={false} />
        {second && <Bar dataKey="b" stackId="s" fill={second} radius={[5, 5, 0, 0]} isAnimationActive={false} />}
        {goal && <ReferenceLine y={goal} stroke="var(--muted-foreground)" strokeDasharray="5 5" />}
      </BarChart>
    </Frame>
  )
}
export function Trend({ data, label, color, height, fmt, goal, every, close }: Props) {
  const all = [...data.flatMap((d) => d.a ?? []), ...(goal ? [goal] : [])], lo = Math.min(...all), hi = Math.max(...all), steps = all.length ? between(close ? lo - 1 : lo * 0.95, close ? hi + 1 : hi * 1.04) : [0, 1]
  return (
    <Frame label={label} height={height}>
      <LineChart data={data} margin={{ ...m, right: 10 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} interval={every ?? 0} height={26} padding={{ left: 8, right: 8 }} />
        <YAxis width={40} tick={tick} tickLine={false} axisLine={false} tickFormatter={short} ticks={steps} interval={0} domain={[steps[0], steps[steps.length - 1]]} />
        <Tooltip content={<Tip fmt={fmt} />} isAnimationActive={false} />
        {goal && <ReferenceLine y={goal} stroke="var(--muted-foreground)" strokeDasharray="5 5" />}
        <Line dataKey="a" stroke={color} strokeWidth={3} dot={data.length <= 12 || (close && data.filter((x) => x.a != null).length <= 20) ? { r: 4, fill: color, strokeWidth: 0 } : false} connectNulls isAnimationActive={false} />
      </LineChart>
    </Frame>
  )
}
export function HeartRate({ data, label }: { data: { t: number; v: number }[]; label: string }) {
  const end = data.at(-1)?.t ?? 0, clock = (t: number) => (end >= 3600 ? `${Math.floor(t / 3600)}:${String(Math.round((t % 3600) / 60)).padStart(2, "0")}` : `${Math.round(t / 60)} min`)
  return (
    <Frame label={label} height={190}>
      <AreaChart data={data} margin={{ ...m, right: 14 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="t" type="number" domain={[0, end]} ticks={[0, end / 2, end]} tickFormatter={clock} tick={tick} tickLine={false} axisLine={false} height={26} />
        <YAxis width={40} tick={tick} tickLine={false} axisLine={false} tickCount={4} allowDecimals={false} domain={[(min: number) => Math.floor(min / 10) * 10, (max: number) => Math.ceil(max / 10) * 10]} />
        <Tooltip isAnimationActive={false} content={({ active, payload }: any) => (active && payload?.[0] ? <div className="rounded-xl border bg-card px-3 py-2 text-sm"><b>{payload[0].payload.v} bpm</b><div className="text-muted-foreground">{clock(payload[0].payload.t)}</div></div> : null)} />
        <Area dataKey="v" stroke="var(--move-line)" fill="var(--move)" fillOpacity={0.22} strokeWidth={2.5} isAnimationActive={false} />
      </AreaChart>
    </Frame>
  )
}
