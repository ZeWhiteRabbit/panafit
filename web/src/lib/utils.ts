import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))
export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
export const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)
export const nn = <T,>(a: (T | null | undefined)[]) => a.filter((x): x is T => x != null)

const pad = (n: number) => String(n).padStart(2, "0")
export const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
export const parseDay = (k: string) => new Date(k.slice(0, 10) + "T00:00")
export const TODAY = parseDay(key(new Date()))
export const DOW = (TODAY.getDay() + 6) % 7                       // Monday = 0
export const monday = (week = 0) => addDays(TODAY, -DOW + week * 7)
export const daysAgo = (d: Date) => Math.round((TODAY.getTime() - parseDay(key(d)).getTime()) / 864e5)

const f = (o: Intl.DateTimeFormatOptions) => (d: Date) => d.toLocaleDateString("en-GB", o)
export const longDate = f({ weekday: "long", day: "numeric", month: "long" })
export const shortDate = f({ weekday: "short", day: "numeric", month: "short" })
export const dayMonth = f({ day: "numeric", month: "short" })
export const weekday = f({ weekday: "long" })
export const monthName = f({ month: "short" })

export const num = (x: number) => Math.round(x).toLocaleString("en-GB")
export const hm = (h: number) => { const t = Math.round(h * 60); return `${Math.floor(t / 60)}h ${pad(t % 60)}m` }
export const dur = (m: number) => (m >= 60 ? hm(m / 60) : `${Math.round(m)} min`)
export const mmss = (s: number) => `${Math.floor(Math.round(s) / 60)}:${pad(Math.round(s) % 60)}`
