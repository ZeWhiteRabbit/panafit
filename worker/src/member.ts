import { DurableObject } from "cloudflare:workers"
import { Db, now, upgrade, wall, type Env } from "./env"
import * as I from "./insights"
import { day, isDay, isNum, iso, round } from "./num"
import { LOGINS, Trouble, garmin, isBrand, type Service, type Token } from "./trackers"

/** Everything about one person's health lives in this database and nowhere else. Its name is the person's id, and only the Hub can open it, after it checked who is asking. */
const STEPS = [[
  "CREATE TABLE day(d TEXT PRIMARY KEY, j TEXT NOT NULL) WITHOUT ROWID", "CREATE TABLE act(id INTEGER PRIMARY KEY, start TEXT NOT NULL, j TEXT NOT NULL)",
  "CREATE TABLE insight(id INTEGER PRIMARY KEY, made TEXT NOT NULL, kind TEXT NOT NULL, j TEXT NOT NULL, fb TEXT)", "CREATE TABLE weight(d TEXT PRIMARY KEY, kg REAL NOT NULL) WITHOUT ROWID",
  "CREATE TABLE intake(id INTEGER PRIMARY KEY, at TEXT NOT NULL, kind TEXT NOT NULL, n REAL NOT NULL, what TEXT)", "CREATE TABLE chat(id INTEGER PRIMARY KEY, at INTEGER NOT NULL, q TEXT NOT NULL, a TEXT NOT NULL)",
  "CREATE TABLE kv(k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID",
], [
  "CREATE TABLE link(service TEXT PRIMARY KEY, access TEXT NOT NULL, j TEXT NOT NULL) WITHOUT ROWID",      // a connected tracker. access is encrypted by the Hub
]]
export const MEMBER_STEP = STEPS.length

const NUM: Record<string, [number, number]> = { sleep: [0, 24], deep: [0, 1], hrv: [1, 400], rhr: [20, 200], stress: [0, 100], steps: [0, 200000], act: [0, 20000], rest: [0, 6000], mod: [0, 1440], vig: [0, 1440], battery: [0, 100], bmax: [0, 100] }
const ANUM: Record<string, [number, number]> = { min: [0.5, 5000], hr: [0, 250], max: [0, 260], km: [0, 2000], cal: [0, 30000] }
const DRINKS: Record<string, [number, number]> = { water: [10, 5000], caffeine: [1, 2000], alcohol: [0.5, 500], nicotine: [1, 60] }      // ml, mg, grams of pure alcohol, and times
const UNIT: Record<string, string> = { water: "ml", caffeine: "mg", alcohol: "g pure alcohol", nicotine: "times" }
const NICOTINE = ["cigarette", "vape", "heated", "pouch", "gum"]
type O = Record<string, any>
const pick = (o: O, spec: Record<string, [number, number]>): O => Object.fromEntries(Object.entries(spec).filter(([k, [a, b]]) => isNum(o[k]) && a <= o[k] && o[k] <= b).map(([k]) => [k, round(o[k], 4)]))
const kilos = (x: unknown) => (isNum(x) && x >= 30 && x <= 350 ? round(x, 1) : null)
const isObject = (o: unknown): o is O => !!o && typeof o === "object" && !Array.isArray(o)
/** The settings a member's app may save, and what each may hold. Anything else is refused, so a fault or a trick cannot leave something behind that breaks the app at the next start. */
const whole = (a: number, b: number, zero = false) => (x: unknown) => Number.isInteger(x) && ((zero && x === 0) || (a <= (x as number) && (x as number) <= b)), text = (n: number) => (x: unknown) => typeof x === "string" && x.length <= n, maybe = (f: (x: unknown) => boolean) => (x: unknown) => x === null || f(x)
const names = (x: unknown) => Array.isArray(x) && x.length <= 100 && x.every(text(60)), sized = (n: number) => (x: unknown) => isObject(x) && JSON.stringify(x).length <= n, each = (n: number, f: (k: string, v: unknown) => boolean) => (x: unknown) => isObject(x) && Object.keys(x).length <= n && Object.entries(x).every(([k, v]) => f(k, v))
const STATE: Record<string, (x: unknown) => boolean> = {
  days: whole(1, 7), limit: whole(5, 600), seen: (x) => isNum(x) && x >= 0, maxhr: whole(100, 230, true), height: whole(120, 230, true),
  goal: text(40), event: text(300), around: text(300), theme: (x) => x === "" || x === "light" || x === "dark", news: text(20), planAnswer: maybe(text(40)),
  sports: names, todayOrder: names, todayHide: names, goalOrder: names, done: each(4000, (k, v) => isDay(k) && (v === 0 || v === 1)), goals: each(100, (k, v) => k.length <= 60 && isNum(v) && v >= 0 && v <= 1e6),
  weightGoal: maybe((x) => isObject(x) && kilos(x.kg) !== null && kilos(x.from) !== null && isDay(String(x.d))), quiet: maybe((x) => isObject(x) && text(100)(x.k) && text(20)(x.d)),
  ready: maybe(sized(5000)), plan: maybe(sized(120_000)), planPrev: maybe(sized(120_000)), draft: maybe(sized(120_000)),
}

/** How far a connected tracker is. back: the oldest day loaded so far. */
export type Link = { service: string; since: number; last: number; back: string; done: boolean; bad: boolean; tries: number; next: number }
const HISTORY = 399                                                // days, as many as the app shows
/** What the Hub gives along when it asks for insights. */
export type Helper = { ask: (prompt: string, kind: string) => Promise<{ text?: string; error?: string }>; still: () => Promise<{ health: boolean; ai: boolean }> }

export class Member extends DurableObject<Env> {
  private made = false
  private base = new Db(this.ctx.storage.sql)
  /** The tables are made on first use, and again after everything was deleted. */
  private get db() { if (!this.made) { upgrade(this.ctx.storage, STEPS); this.made = true } return this.base }
  private today() { return day(wall(this.env.TZ).date) }
  private dayOk(s: unknown): s is string { return typeof s === "string" && isDay(s.slice(0, 10)) && s >= "2000-01-01" && day(s) <= this.today() + 1 }
  private get<T = any>(k: string, other: T): T { const r = this.db.one("SELECT v FROM kv WHERE k=?", k); return r ? JSON.parse(r.v) : other }
  private put(k: string, v: unknown) { this.db.run("INSERT INTO kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", k, JSON.stringify(v)) }

  async wipe() { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); this.made = false; this.life++; this.token = null }
  size() { return this.ctx.storage.sql.databaseSize }

  state(j: O) {
    const l = Object.entries(j).filter(([k]) => Object.hasOwn(STATE, k))
    if (l.some(([k, v]) => !STATE[k]!(v))) return "That setting could not be saved."
    this.put("state", { ...this.get("state", {}), ...Object.fromEntries(l) }); return ""
  }

  /** One weight a day. Without a number, the day's entry is removed. */
  weight(d: unknown, value: unknown) {
    const kg = kilos(value)
    if (!this.dayOk(d) || (value != null && kg === null)) return "Enter a weight between 30 and 350 kg, for today or an earlier day."
    if (kg === null) this.db.run("DELETE FROM weight WHERE d=?", d.slice(0, 10))
    else this.db.run("INSERT INTO weight(d,kg) VALUES(?,?) ON CONFLICT(d) DO UPDATE SET kg=excluded.kg", d.slice(0, 10), kg)
    return ""
  }
  /** A night typed in by hand. It wins over the tracker, and it can be removed again. */
  sleep(d: unknown, h: unknown) {
    if (!this.dayOk(d) || (h != null && !(isNum(h) && h >= 0.5 && h <= 20))) return "Enter between 30 minutes and 20 hours, for last night or an earlier one."
    const at = d.slice(0, 10), r = this.db.one("SELECT j FROM day WHERE d=?", at), { sleep: _s, deep: _d, own, ...v } = r ? JSON.parse(r.j) : ({} as O)
    if (h == null && !own) return ""
    if (h != null) Object.assign(v, { sleep: round(h as number, 3), own: 1 })
    if (Object.keys(v).length) this.db.run("INSERT INTO day(d,j) VALUES(?,?) ON CONFLICT(d) DO UPDATE SET j=excluded.j", at, JSON.stringify(v))
    else this.db.run("DELETE FROM day WHERE d=?", at)
    return ""
  }
  /** One drink, at the time on the person's own clock. With only an id to remove, that one goes. */
  drink(j: O): { error?: string; ok?: true; id?: number } {
    if (Number.isInteger(j.remove)) { this.db.run("DELETE FROM intake WHERE id=?", j.remove); return { ok: true } }
    const { at, kind, n } = j, what = j.what ?? null, range = typeof kind === "string" && Object.hasOwn(DRINKS, kind) ? DRINKS[kind]! : null
    if (typeof at !== "string" || !/^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d$/.test(at) || !this.dayOk(at) || !range || !isNum(n) || (kind === "nicotine" ? !NICOTINE.includes(what) : what !== null)) return { error: "Bad request" }
    if (n < range[0] || n > range[1] || (kind === "nicotine" && !Number.isInteger(n))) return { error: "That amount does not look right. Check it and try again." }
    if (this.db.one("SELECT COUNT(*) c FROM intake WHERE substr(at,1,10)=?", at.slice(0, 10)).c >= 60) return { error: "That day already has 60 entries." }
    return { ok: true, id: this.db.one("INSERT INTO intake(at,kind,n,what) VALUES(?,?,?,?) RETURNING id", at, kind, round(n, 2), what).id }
  }
  /** live: from a connected tracker, which corrects its own earlier numbers. A file only fills gaps. What somebody typed in wins over both. Returns how much was read, or with live, how much is new. */
  import(days: unknown[], acts: unknown[], weights: unknown[], live = false) {
    let n = 0
    this.db
    this.ctx.storage.transactionSync(() => {
      for (const o of days) if (isObject(o) && this.dayOk(o.date)) {
        const v = pick(o, NUM), d = o.date.slice(0, 10), r = this.db.one("SELECT j FROM day WHERE d=?", d), old: O = r ? JSON.parse(r.j) : {}
        if (old.own) delete v.deep                                  // a night typed in by hand has no deep sleep share
        if (!Object.keys(v).length) continue
        if (live && old.own) delete v.sleep
        const j = JSON.stringify(live ? { ...old, ...v } : { ...v, ...old })
        if (j !== r?.j) this.db.run("INSERT INTO day(d,j) VALUES(?,?) ON CONFLICT(d) DO UPDATE SET j=excluded.j", d, j)
        if (!live || j !== r?.j) n++
      }
      const known = acts.length ? this.db.rows<{ id: number; start: string; j: string }>("SELECT id,start,j FROM act") : [], at = new Map<string, Set<number>>(), text = new Map(known.map((a) => [a.id, a.start + a.j]))
      for (const a of known) at.set(a.start.slice(0, 16), (at.get(a.start.slice(0, 16)) ?? new Set()).add(a.id))
      for (const o of acts) if (isObject(o) && this.dayOk(o.date) && Number.isSafeInteger(o.id) && o.id > 0) {
        const v: O = { km: 0, hr: 0, max: 0, cal: 0, ...pick(o, ANUM) }
        if (!("min" in v)) continue
        v.type = String(o.type || "other").slice(0, 60); v.title = String(o.title || "Workout").slice(0, 120)
        const start = o.date.slice(0, 19), key = o.date.slice(0, 16), j = JSON.stringify(v)
        for (const id of at.get(key) ?? []) if (id !== o.id) { this.db.run("DELETE FROM act WHERE id=?", id); text.delete(id) }      // the same workout from another file
        at.set(key, new Set([o.id]))
        if (!live || text.get(o.id) !== start + j) n++
        if (text.get(o.id) !== start + j) this.db.run("INSERT INTO act(id,start,j) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET start=excluded.start,j=excluded.j", o.id, start, j)
        text.set(o.id, start + j)
      }
      for (const o of weights) if (isObject(o) && this.dayOk(o.date) && kilos(o.kg)) n += this.db.run("INSERT OR IGNORE INTO weight(d,kg) VALUES(?,?)", o.date.slice(0, 10), kilos(o.kg))      // what the person typed in always wins
      if (n) this.put("synced", now())
    })
    return n
  }

  // ---------------------------------------------------------------- a connected tracker
  private life = 0                                                    // goes up when everything was deleted, so that a sync under way stops writing
  private busy = false
  private token: (Token & { of: string }) | null = null
  private linked() { const r = this.db.one("SELECT service,j FROM link"); return r ? ({ service: r.service, ...JSON.parse(r.j) } as Link) : null }
  private keepLink({ service, ...j }: Link) { this.db.run("UPDATE link SET j=? WHERE service=?", JSON.stringify(j), service) }
  link() { const l = this.linked(); return l && { ...l, busy: this.busy } }
  access() { const r = this.db.one("SELECT service,access FROM link"); return r ? { service: r.service as string, access: r.access as string } : null }
  attach(service: string, access: string) {
    const old = this.linked(), j: Omit<Link, "service"> = { since: now(), last: 0, back: "", done: false, bad: false, tries: 0, next: 0 }
    this.token = null; this.life++
    this.db.run("DELETE FROM link")
    this.db.run("INSERT INTO link(service,access,j) VALUES(?,?,?)", service, access, JSON.stringify(old?.service === service ? { ...j, back: old.back, done: old.done } : j))      // a new key for the same service goes on where the old one stopped
  }
  detach() { this.token = null; this.life++; this.db.run("DELETE FROM link") }
  private serviceOf(id: string): Service | null { return id === "garmin" ? garmin(this.env.GARMIN_BASE, this.env.GARMIN_BASE ? 0 : undefined) : isBrand(id) ? LOGINS[id].service(this.env) : null }
  /** The Hub encrypted a new access for the same connection. */
  rekey(service: string, access: string) { this.db.run("UPDATE link SET access=? WHERE service=?", access, service) }
  /** Reads the last days when the last time is older than age seconds, and then the history, newest first. It stops after about a minute and says what is left. */
  async sync(key: string, age: number): Promise<{ more: boolean; bad: boolean; finished: boolean; news: number; why?: string; key?: string } | null> {
    let l = this.linked()
    const s = l && this.serviceOf(l.service)
    if (!l || !s || this.busy || l.bad || (age > 0 && l.next > now())) return null
    const life = this.life, stop = Date.now() + 60_000, gone = () => life !== this.life, today = this.today(), first = iso(today - HISTORY)
    let news = 0, fresh: string | undefined
    const credit = () => { const l: string[] = this.get("from", []); if (!l.includes(s.name)) this.put("from", [...l, s.name]) }      // the app names the service wherever its data is shown, also after disconnecting
    this.busy = true
    const read = async (from: number, to: number) => {
      for (let again = false; ; again = true) {
        if (again || this.token?.of !== s.name || this.token.until - 1800 < now()) { this.token = { ...(await s.token(fresh ?? key)), of: s.name }; fresh = this.token.key ?? fresh }
        try { return await s.pull(this.token.text, iso(from), iso(to)) } catch (e) { if (again || !(e instanceof Trouble) || e.kind !== "key") throw e }      // an old token: get a new one, once
      }
    }
    try {
      if (now() - l.last >= age) {
        // the last week again, because watches deliver late, and everything since the last time
        for (let a = Math.min(today - 6, l.last ? day(wall(this.env.TZ, l.last * 1000).date) - 1 : today); a <= today; a += s.span) {
          const f = await read(Math.max(a, today - HISTORY), Math.min(today, a + s.span - 1)); if (gone()) return null
          news += this.import(f.days, f.acts, f.weights, true); if (news) credit()
        }
        l = { ...l, last: now(), back: l.back || iso(today - 6), tries: 0, next: 0 }; this.keepLink(l)
      }
      const was = l.done
      for (let empty = 0; !l.done && Date.now() < stop; ) {
        const end = day(l.back) - 1, from = Math.max(end - s.span + 1, today - HISTORY)
        if (end < today - HISTORY) { l = { ...l, done: true }; this.keepLink(l); break }
        const f = await read(from, end); if (gone()) return null
        news += this.import(f.days, f.acts, f.weights, true); if (news) credit()
        empty = f.days.some((d) => Object.keys(d).length > 2) || f.acts.length ? 0 : empty + s.span
        l = { ...l, back: iso(from), done: empty >= 84 || iso(from) <= first, tries: 0, next: 0 }; this.keepLink(l)      // twelve empty weeks: there was no tracker before
      }
      return { more: !l.done, bad: false, finished: l.done && !was, news, key: fresh }
    } catch (e) {
      if (gone()) return null
      if (!(e instanceof Trouble)) throw e
      const tries = l.tries + 1
      l = { ...l, bad: e.kind === "key", tries, next: now() + Math.min(6 * 3600, 300 * 2 ** Math.min(tries - 1, 6)) }; this.keepLink(l)
      return { more: false, bad: l.bad, finished: false, news, key: fresh, why: `${e.kind} ${e.message}` }
    } finally { this.busy = false }
  }

  /** Everything the app shows, as text, so it is not taken apart and put together again on the way. */
  data(today: string, coach: boolean) {
    const t = day(today), from = iso(t - 399), db = this.db, days = new Map(db.rows("SELECT d,j FROM day WHERE d>=?", from).map((r) => [r.d, r.j]))
    let rest = 0
    const insights = db.rows("SELECT id,made,j,fb FROM insight ORDER BY id DESC LIMIT 1000").flatMap((r) => {      // every lasting pattern, and the latest forty others
      const { spec, miss, low, score, ...j } = JSON.parse(r.j), lasting = !j.live && !j.gone
      if (!lasting) rest++
      return lasting || rest <= 40 ? [{ id: r.id, made: r.made, fb: r.fb, ...j }] : []
    })
    return JSON.stringify({
      days: Array.from({ length: 400 }, (_, i) => { const d = iso(t - 399 + i); return { date: d, ...JSON.parse(days.get(d) ?? "{}") } }),
      acts: db.rows("SELECT id,start,j FROM act WHERE start>=? ORDER BY start DESC LIMIT 3000", from).map((r) => ({ id: r.id, date: r.start, ...JSON.parse(r.j) })), insights,
      week: this.get("week", null), planCheck: this.get("plan_check", null), chat: db.rows("SELECT id,at,q,a FROM chat ORDER BY id DESC LIMIT 40").reverse(), state: this.get("state", {}), synced: this.get("synced", null), from: this.get("from", []), status: { state: "idle", error: "" }, coach,
      hasData: !!db.one(`SELECT 1 FROM day WHERE j LIKE '%"steps"%' OR j LIKE '%"hrv"%' OR j LIKE '%"stress"%' OR j LIKE '%"act"%' LIMIT 1`),
      intake: db.rows("SELECT id,at,kind,n,what FROM intake WHERE at>=? ORDER BY at DESC, id DESC LIMIT 12000", from).reverse().map((r) => [r.id, r.at, r.kind, r.n, ...(r.what === null ? [] : [r.what])]),
      weights: db.rows("SELECT d,kg FROM weight ORDER BY d DESC LIMIT 2000").reverse().map((r) => ({ date: r.d, kg: r.kg })),
    })
  }
  fresh() { return { synced: this.get("synced", null), insight: this.db.one("SELECT COALESCE(MAX(id),0) n FROM insight").n as number, week: this.get<O | null>("week", null)?.made ?? null, plan: this.get<O | null>("plan_check", null)?.made ?? null } }
  export() {
    const db = this.db
    return JSON.stringify({
      days: db.rows("SELECT d,j FROM day ORDER BY d").map((r) => ({ date: r.d, ...JSON.parse(r.j) })), workouts: db.rows("SELECT id,start,j FROM act ORDER BY start").map((r) => ({ id: r.id, date: r.start, ...JSON.parse(r.j) })),
      weights: db.rows("SELECT d,kg FROM weight ORDER BY d").map((r) => ({ date: r.d, kg: r.kg })), drinks: db.rows("SELECT at,kind,n,what FROM intake ORDER BY at").map((r) => ({ at: r.at, kind: r.kind, amount: r.n, unit: UNIT[r.kind], ...(r.what ? { product: r.what } : {}) })),
      insights: db.rows("SELECT made,j,fb FROM insight ORDER BY id").map((r) => ({ made: r.made, feedback: r.fb, ...JSON.parse(r.j) })), coachChat: db.rows("SELECT at,q,a FROM chat ORDER BY id").map((r) => ({ at: r.at, question: r.q, answer: r.a })),
      tracker: this.linked()?.service ?? null, dataFrom: this.get("from", []), settings: Object.fromEntries(db.rows("SELECT k,v FROM kv WHERE k<>'from'").map((r) => [r.k, JSON.parse(r.v)])),
    })
  }
  /** Says whether this was the first answer to that insight. */
  feedback(id: number, fb: string | null) {
    const first = !!this.db.one("SELECT 1 FROM insight WHERE id=? AND fb IS NULL", id)
    this.db.run("UPDATE insight SET fb=? WHERE id=?", fb, id)
    return first
  }
  chat(q: string, a: string) {
    const id = this.db.one("INSERT INTO chat(at,q,a) VALUES(?,?,?) RETURNING id", now(), q, a).id as number
    this.db.run("DELETE FROM chat WHERE id<=?", id - 200)
    return id
  }
  clearChat() { this.db.run("DELETE FROM chat") }

  // ---------------------------------------------------------------- insights
  /** Adds up each day's drinks for the insights. late: caffeine from 14:00 on. */
  private drinks() {
    const out: Record<string, O> = {}
    for (const { at, kind, n } of this.db.rows("SELECT at,kind,n FROM intake")) {
      const d = (out[at.slice(0, 10)] ??= { logged: 1, alc: 0, caf: 0, late: 0 })
      if (kind === "alcohol") d.alc += n
      else if (kind === "caffeine") { d.caf += n; if (at.slice(11, 13) >= "14") d.late += n }
    }
    return out
  }
  /** The Sunday job. clock: the local date and time, "2026-12-27T18:05:00". due: the moment since when new insights are wanted. Returns false if there is nothing to do yet. */
  async insights(clock: string, due: string, first: boolean, may: { ai: boolean; patterns: boolean }, help: Helper): Promise<boolean> {
    const db = this.db, ran = this.get<string | null>("insights_ran", null), today = day(clock)
    if (ran && (first || ran >= due)) return true
    const days: Record<string, O> = Object.fromEntries(db.rows("SELECT d,j FROM day").map((r) => [r.d, JSON.parse(r.j)])), dates = Object.keys(days).sort()
    if (dates.length < 7) return false
    const newest = Math.min(today, day(dates.at(-1)!)), old = today - newest > 6
    if (!first && old) return false                                  // nothing new this week: say nothing
    const acts = db.rows("SELECT start,j FROM act").map((r) => ({ date: r.start, ...JSON.parse(r.j) }) as I.Act), cards: I.Stored[] = db.rows("SELECT id,made,j,fb FROM insight ORDER BY id DESC").map((r) => ({ id: r.id, made: r.made, j: JSON.parse(r.j), fb: r.fb }))
    for (const [d, x] of Object.entries(this.drinks())) if (days[d]) Object.assign(days[d]!, x)
    const s = this.get<O>("state", {}), D = new I.Data(days, acts, newest)
    let found: I.Card[], w: O, text: string
    try { found = I.findings(D, s.plan, s.done ?? {}); [w, text] = I.week(D, s.plan, s.done ?? {}) } catch { found = I.findings(D); [w, text] = I.week(D) }      // a plan in an unknown shape
    if (old) found = found.filter((f) => !f.live)                     // old history says nothing about "this week"
    const known = new Map([...cards].reverse().filter((c) => c.j.spec && !c.j.gone && c.fb !== "no").map((c) => [c.j.kind, c.j]))
    for (const j of known.values()) { const f = I.idea(D, j.spec, j.tip, false); if (f) found.push(f) }      // look again at what the AI found earlier
    if (may.ai && may.patterns && dates.length >= I.START && known.size < 6) {
      const a = await help.ask(I.searchPrompt(D, found.filter((f) => !I.secret(f)).map((f) => f.title)), "patterns"), tried = Object.fromEntries(Object.entries(this.get<Record<string, string>>("ideas_tried", {})).filter(([, d]) => today - day(d) < I.AGAIN))
      for (const [sp, tip] of I.ideas(a.text ?? "")) {
        const n = I.name(sp), f = !known.has(n) && !(n in tried) ? I.idea(D, sp, tip) : null      // trying the same idea every week would let chance in
        if (f) found.push(f); else if (!known.has(n)) tried[n] ??= iso(today)
      }
      if ((await help.still()).health) this.put("ideas_tried", tried)
    }
    const [update, top] = I.settle(found, cards, today)
    let items = I.pick(top)
    if (may.ai && top.some((f) => !I.secret(f))) {
      const a = await help.ask(I.prompt(w, text, top), "insights")
      if (a.text) {
        const own = items.filter(I.secret).slice(0, 1)                // keep a finding about drinks, in our own words
        ;[text, items] = I.merge(a.text, text, w, top.filter((f) => !I.secret(f)))
        items = [...items.slice(0, 3 - own.length), ...own]
      }
    }
    if (!(await help.still()).health) return false                     // deleted or withdrawn while we were working
    const made = iso(today)
    this.ctx.storage.transactionSync(() => {
      for (const [id, j] of update) db.run("UPDATE insight SET j=? WHERE id=?", JSON.stringify(j), id)
      for (const f of items) if (f.old) db.run("DELETE FROM insight WHERE id=?", f.old)      // a changed pattern takes the place of its old card
      for (const { old: _, ...f } of [...items].reverse()) db.run("INSERT INTO insight(made,kind,j) VALUES(?,?,?)", made, f.kind, JSON.stringify(f))
      if (!old) this.put("week", { made, text })
      this.put("insights_ran", clock)
    })
    if (may.ai && !first && !old) await this.checkPlan(D, day(due) + 1, made, help)
    return true
  }
  /** After the insights: does the coming week of the plan still fit? At most one small change, and only the person can accept it. */
  private async checkPlan(D: I.Data, monday: number, made: string, help: Helper) {
    const s = this.get<O>("state", {}), plan = s.plan as I.Plan | undefined
    try {
      const n = plan ? Math.floor((monday - day(plan.start)) / 7) : -1, coming = plan?.weeks[n]?.sessions
      if (!plan || !coming?.length) return
      const past = I.planHistory(D, plan, s.done ?? {})
      if (past.reduce((q, w) => q + w.sessions.length, 0) < 2) return
      const a = await help.ask(I.planPrompt(D, past, coming, s.around ? { planAround: s.around } : {}), "check")
      if (!a.text) return
      const x = I.planChange(a.text, coming), still = await help.still()
      if (!still.health || !still.ai) return
      if (x && !(x.why && I.careful(x.why) && I.onlyKnown(x.why, I.spaced([past, coming, x.new])))) x.why = "It fits better with how your last weeks went."
      this.put("plan_check", { made, week: iso(monday), start: plan.start, change: x })
    } catch (e) { if (!(e instanceof TypeError || e instanceof RangeError)) throw e }      // a plan in an unknown shape
  }

  // ---------------------------------------------------------------- going back in time
  /** Puts this database back to a moment of the last 30 days, or to a mark. Returns a mark of how it was just before. */
  async rewind(to: { at: number } | { mark: string }) {
    const mark = "mark" in to ? to.mark : await this.ctx.storage.getBookmarkForTime(to.at * 1000)
    return this.ctx.storage.onNextSessionRestoreBookmark(mark)
  }
  /** Ends this instance, so the restore happens when it is opened again. */
  stop() { setTimeout(() => this.ctx.abort("restoring"), 50) }
}
