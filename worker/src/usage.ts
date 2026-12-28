import type { Db } from "./env"
import { day as num, iso, middle, round } from "./num"

/** Statistics for the owner. Two things are counted, and neither is health data:
 *  - which days a member opened the app (table active, 90 days, deleted with the account),
 *  - how often a part of the app is used, as a total for everybody together (table total, one year, no member in it).
 *  The owner's own use is left out, so it does not blur a small beta. Totals about parts of the app are shown only when at
 *  least FEW members used the app in that time: below that, a total would say what one person does. */
const FEW = 3, KEEP_ACTIVE = 90, KEEP_TOTAL = 365
export const SCREENS = ["today", "workouts", "workout", "goals", "coach", "insights", "insight", "plan", "build", "ready", "health", "steps", "calories", "hrv", "stress", "battery", "sleep", "weight", "habits", "settings", "news"]
const DID = ["question", "newplan", "plan", "sleep", "weight", "habit", "goals", "layout", "invite"]
const FROM = "Invited by members"
export const AI = ["coach", "plan", "insights", "check", "patterns"] as const
/** Dollars for a million tokens, read and written: platform.claude.com/docs/en/about-claude/pricing on 26 December 2026 */
export const PRICES: Record<string, [number, number]> = { "claude-fable-5-2": [8, 40], "claude-opus-5-6": [4, 20], "claude-opus-5-5": [4, 20], "claude-sonnet-5-6": [2, 10], "claude-sonnet-5-5": [2, 10], "claude-haiku-5-5": [0.1, 0.5] }
const SETUP = ["created", "profile_at", "health_at", "goal_at", "plan_at", "done_at"] as const
const ADD = "INSERT INTO total(day,what,n) VALUES(?,?,?) ON CONFLICT(day,what) DO UPDATE SET n=n+excluded.n"
type P = { id: string; invite: string | null; ai: number } & Record<(typeof SETUP)[number], number | null>

export class Usage {
  private waiting = new Map<string, number>()
  private timer: ReturnType<typeof setTimeout> | null = null
  /** clock: the local date and hour at a moment in milliseconds. */
  constructor(private db: Db, private clock: (ms?: number) => { date: string; hour: number }) {}
  /** Kept in memory for a few seconds and written together, so counting never slows an answer down. */
  add(what: string, n = 1) {
    if (!n) return
    const k = this.clock().date + " " + what
    this.waiting.set(k, (this.waiting.get(k) ?? 0) + n)
    this.timer ??= setTimeout(() => this.flush(), 4000)
  }
  flush() {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
    const l = [...this.waiting]; this.waiting.clear()
    for (const [k, n] of l) this.db.run(ADD, k.slice(0, 10), k.slice(11), n)
  }
  /** A measurement of today, not a sum. */
  keep(what: string, n: number) { this.db.run("INSERT INTO total(day,what,n) VALUES(?,?,?) ON CONFLICT(day,what) DO UPDATE SET n=excluded.n", this.clock().date, what, n) }
  /** An account that was started and never finished is deleted after a week. Only that it happened is kept, on the day it was made. */
  left(created: number) { this.db.run(ADD, this.clock(created * 1000).date, "on:left", 1) }
  /** At most once an hour for each member. */
  visit(pid: string, owner: boolean) {
    if (owner) return
    this.db.run("INSERT OR IGNORE INTO active(day,person) VALUES(?,?)", this.clock().date, pid)
    this.add("hour:" + String(this.clock().hour).padStart(2, "0"))
  }
  tidy() {
    const ago = (n: number) => iso(num(this.clock().date) - n)
    this.db.run("DELETE FROM active WHERE day<? OR person NOT IN (SELECT id FROM person)", ago(KEEP_ACTIVE))
    this.db.run("DELETE FROM total WHERE day<?", ago(KEEP_TOTAL))
  }

  /** How far the people came who joined in this time, how long it took them, and with which code. */
  private onboarding(owner: string, start: string, n: (k: string) => number, active: Set<string>) {
    const who = this.db.rows<P>(`SELECT id,invite,ai,${SETUP.join()} FROM person WHERE email<>?`, owner).filter((r) => this.clock(r.created! * 1000).date >= start), gone = n("on:left"), done = who.filter((r) => r.done_at)
    let before = who.length + gone
    const steps = SETUP.map((k, i) => {
      const m = i ? who.filter((r) => SETUP.slice(1, i + 1).every((x) => r[x])).length : before, p = SETUP[i - 1]!, times = i ? who.filter((r) => r[k] && r[p] && r[k]! >= r[p]!).map((r) => r[k]! - r[p]!) : [], lost = before - m
      before = m
      return { k, n: m, lost, time: middle(times) }
    })
    const alias = new Map(this.db.rows("SELECT code,label,maker FROM invite_code").map((r) => [r.code, r.maker === null ? r.label || r.code : FROM])), codes = new Map<string | null, { t: string; n: number; done: number; active: number }>()
    for (const r of who) {
      const t = r.invite ? alias.get(r.invite) ?? r.invite : "Without a code", k = t === FROM ? FROM : r.invite, c = codes.get(k) ?? { t, n: 0, done: 0, active: 0 }
      c.n++; c.done += r.done_at ? 1 : 0; c.active += active.has(r.id) ? 1 : 0; codes.set(k, c)
    }
    return { steps, time: middle(done.map((r) => r.done_at! - r.created!)), right: n("on:right"), wrong: n("on:wrong"), deleted: n("on:deleted"), ai: done.length >= FEW ? [done.filter((r) => r.ai).length, done.length] : null, codes: [...codes.values()].sort((a, b) => b.n - a.n) }
  }

  /** Everything the Statistics page shows for the last days. */
  look(owner: string, days: number, models: Record<string, string>) {
    this.flush()
    const db = this.db, today = num(this.clock().date), day = (n: number) => iso(today - n), start = day(days - 1), before = day(2 * days - 1)
    const people = new Map(db.rows("SELECT id,created FROM person WHERE email<>?", owner).map((r) => [r.id as string, this.clock(r.created * 1000).date]))
    const first = db.rows("SELECT MIN(day) d FROM total UNION ALL SELECT MIN(day) d FROM active").map((r) => r.d).filter(Boolean).sort()[0] ?? day(0), same = days <= 30 && first <= before      // compare only with a time that was counted completely
    const here = new Map<string, string[]>()
    for (const r of db.rows("SELECT day,person FROM active WHERE day>=? ORDER BY day", day(KEEP_ACTIVE))) if (people.has(r.person)) here.set(r.person, [...(here.get(r.person) ?? []), r.day])
    const now = new Map([...here].map(([p, d]) => [p, d.filter((x) => x >= start)] as const).filter(([, d]) => d.length)), was = same ? [...here.values()].filter((d) => d.some((x) => before <= x && x < start)).length : null
    const sums = new Map<string, number>(), old = new Map<string, number>(), per = new Map<string, [string, number][]>()
    for (const r of db.rows("SELECT day,what,n FROM total WHERE day>=? ORDER BY day", before)) {
      const m = r.day >= start ? sums : old; m.set(r.what, (m.get(r.what) ?? 0) + r.n)
      if (r.day >= start) per.set(r.what, [...(per.get(r.what) ?? []), [r.day, r.n]])
    }
    const n = (k: string) => sums.get(k) ?? 0, o = (k: string) => old.get(k) ?? 0, enough = now.size >= FEW, enoughBefore = was !== null && was >= FEW
    const parts = (head: string, names: string[]) => (enough ? names.filter((k) => n(`${head}:${k}`)).map((k) => ({ k, n: n(`${head}:${k}`), was: enoughBefore ? o(`${head}:${k}`) : null })).sort((a, b) => b.n - a.n) : [])
    const step = days > 30 ? 7 : 1, line: [string, string][] = []      // 90 days are shown in weeks
    for (let i = Math.floor((days - 1) / step) * step; i >= 0; i -= step) line.push([day(i + step - 1), day(i)])
    const week = [...now].map(([p, d]) => Math.min(7, d.length / (Math.max(1, today - num(start > people.get(p)! ? start : people.get(p)!) + 1) / 7)))
    const back = [1, 2, 3, 4].map((w) => {                            // of the members who joined long enough ago: who came in week 1, 2, ...
      const of = [...people].filter(([, d]) => { const a = today - num(d); return 7 * w + 6 <= a && a <= KEEP_ACTIVE })
      return { week: w, of: of.length, n: of.filter(([p, d]) => here.get(p)?.some((x) => { const a = num(x) - num(d); return 7 * w <= a && a <= 7 * w + 6 })).length }
    })
    const all = (f: (k: string) => number) => AI.reduce((q, k) => q + f(`ai:${k}`), 0), dollars = (f: (k: string) => number, k: string) => f(`ai:${k}:usd`) / 1e6, answers = all(n), lately = new Set([...here].filter(([, d]) => d.some((x) => x >= day(6))).map(([p]) => p))
    return {
      days, since: first, few: FEW, enough,
      members: { all: people.size, active: now.size, was, new: [...people.values()].filter((d) => d >= start).length, week: week.length ? round(week.reduce((a, b) => a + b, 0) / week.length, 1) : 0 },
      active: line.map(([a, b]) => ({ d: a, to: b, n: [...now.values()].filter((d) => d.some((x) => a <= x && x <= b)).length })), back, onboarding: this.onboarding(owner, start, n, lately),
      screens: parts("open", SCREENS), did: parts("do", DID), hours: enough ? Array.from({ length: 24 }, (_, h) => n("hour:" + String(h).padStart(2, "0"))) : [],
      rated: enough ? [n("insight:yes"), n("insight:no")] : null, changes: enough ? [n("change:yes"), n("change:no")] : null,
      ai: {
        kinds: AI.filter((k) => n(`ai:${k}`)).map((k) => ({ k, n: n(`ai:${k}`), in: n(`ai:${k}:in`), out: n(`ai:${k}:out`), model: models[k], cost: round(dollars(n, k), 4) })).sort((a, b) => b.cost - a.cost),
        cost: round(AI.reduce((q, k) => q + dollars(n, k), 0), 4), was: same ? round(AI.reduce((q, k) => q + dollars(o, k), 0), 4) : null, n: answers, failed: n("ai:failed"), ms: round(n("ai:ms") / Math.max(1, answers - n("ai:failed"))),
        people: db.one("SELECT COUNT(DISTINCT person) n FROM ai WHERE day>=?", start).n as number, line: line.map(([a, b]) => ({ d: a, to: b, n: AI.reduce((q, k) => q + (per.get(`ai:${k}`) ?? []).reduce((s, [d, x]) => s + (a <= d && d <= b ? x : 0), 0), 0) })),
      },
      server: { n: n("req"), bad: n("req:bad"), slow: n("req:slow"), phone: n("phone"), ms: round(n("req:ms") / Math.max(1, n("req"))) }, size: (per.get("size") ?? []).map(([d, x]) => ({ d, n: x })),
    }
  }
}
export type Look = ReturnType<Usage["look"]>

/** The same numbers as a spreadsheet file. */
export function table(s: Look) {
  const a = s.active[0]!.d, b = s.active.at(-1)!.to, out: unknown[][] = [["group", "from", "to", "what", "number"]], put = (...r: unknown[]) => { out.push(r) }
  for (const [k, n] of [["members", s.members.all], ["active members", s.members.active], ["new members", s.members.new], ["days a week per active member", s.members.week]]) put("members", a, b, k, n)
  for (const x of s.active) put("active members", x.d, x.to, "", x.n)
  const told = { created: "created an account", profile_at: "added their details", health_at: "gave consent", goal_at: "chose goal and sports", plan_at: "saw the first week", done_at: "finished setup" }
  for (const x of s.onboarding.steps) put("onboarding", a, b, told[x.k], x.n)
  for (const x of s.onboarding.codes) for (const [k, t] of [["n", "joined"], ["done", "finished setup"], ["active", "active in the last 7 days"]] as const) put("invite code", a, b, `${x.t}: ${t}`.replace(/^[=+\-@]+/, ""), x[k])
  for (const x of s.back) put("came back", "", "", `week ${x.week} after joining, of ${x.of}`, x.n)
  for (const x of s.screens) put("opened", a, b, x.k, x.n)
  for (const x of s.did) put("did", a, b, x.k, x.n)
  for (const [l, t] of [[s.rated, "insight useful"], [s.changes, "plan change accepted"]] as const) (l ?? []).forEach((n, i) => put(t, a, b, ["yes", "no"][i], n))
  for (const x of s.ai.kinds) for (const [k, t] of [["n", "answers"], ["in", "tokens read"], ["out", "tokens written"], ["cost", "dollars"]] as const) put("ai " + x.k, a, b, t, x[k])
  for (const x of s.ai.line) put("ai answers", x.d, x.to, "", x.n)
  for (const [k, t] of [["n", "requests"], ["bad", "failed"], ["slow", "slower than 3 seconds"], ["phone", "faults on phones"], ["ms", "average milliseconds"]] as const) put("server", a, b, t, s.server[k])
  for (const x of s.size) put("data", x.d, x.d, "bytes", x.n)
  return out.map((r) => r.map((c) => (/[",\r\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : String(c))).join(",")).join("\r\n") + "\r\n"
}
