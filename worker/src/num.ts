/** Small helpers for numbers and days. A day is a whole number (days since 1970), so sums on days need no clock and no time zone. */
/** Adds without losing the last digits (Neumaier), so 6.85 hours do not become 6.849999. */
export function sum(v: number[]) {
  let s = 0, lost = 0
  for (const x of v) { const t = s + x; lost += Math.abs(s) >= Math.abs(x) ? s - t + x : x - t + s; s = t }
  return s + lost
}
export const mean = (v: number[]) => (v.length ? sum(v) / v.length : 0)

/** Rounds to d digits. An exact half goes to the even neighbour, so many roundings do not drift upwards. */
export function round(x: number, d = 0): number {
  const s = Math.abs(x).toFixed(Math.min(100, d + 30)), cut = s.length - 30, tail = s.slice(cut)
  let n = Number((s.slice(0, cut).replace(/\.$/, "") || "0"))
  const up = tail > "5" + "0".repeat(29) || (tail === "5" + "0".repeat(29) && Number(s[cut - 1] === "." ? s[cut - 2] : s[cut - 1]) % 2 === 1)
  if (up) n = Number((n + 10 ** -d).toFixed(d))
  return x < 0 ? -n || 0 : n
}
/** At most six digits, without zeros at the end: 7, 7.25, 0.95. */
export const short = (v: number) => String(Number(v.toPrecision(6)))
export const thousands = (v: number) => v.toLocaleString("en-US")
export const hours = (h: number) => { const m = round(h * 60); return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m` }
export const middle = (l: number[]) => { const s = [...l].sort((a, b) => a - b), n = s.length; return !n ? null : n % 2 ? s[(n - 1) / 2]! : (s[n / 2 - 1]! + s[n / 2]!) / 2 }

export const day = (iso: string) => Math.round(Date.parse(iso.slice(0, 10) + "T00:00:00Z") / 864e5)
export const iso = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10)
/** 0 = Monday to 6 = Sunday */
export const weekday = (n: number) => (((n + 3) % 7) + 7) % 7
export const isDay = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z")) && new Date(s + "T00:00:00Z").toISOString().slice(0, 10) === s
export const one = (s: unknown) => String(s ?? "").split(/\s+/).filter(Boolean).join(" ")
export const isNum = (x: unknown): x is number => typeof x === "number" && isFinite(x)
