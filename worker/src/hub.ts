import { DurableObject } from "cloudflare:workers"
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto"
import { ADMIN, ADMINS, APP, DAY, Db, POLICY, Refuse, VERSION, VERSIONS, inside, now, upgrade, wall, type Env } from "./env"
import { tooCommon } from "./common"
import { SYSTEM, anonymous, stream, type Said } from "./ai"
import type { Restore, Marks } from "./keeper"
import { deliver, why } from "./mail"
import { AUTO, goneMail, idleMail, knownMail, nudgeMail, passwordMail, pinMail, placeMail, resetMail, trackerMail, twoMail, waitMail, welcomeMail } from "../../web/src/lib/system"
import { WHY, greeting, wrong, type Letter } from "../../web/src/lib/letter"
import { MEMBER_STEP, type Helper } from "./member"
import { day as num, iso, isNum, one as words, weekday } from "./num"
import { GROUPS, LOGINS, Trouble, garmin, isBrand, type Brand, type Group } from "./trackers"
import { fresh32, link32, steps32 } from "./two"
import { AI, PRICES, SCREENS, Usage, table } from "./usage"
import { zip } from "./zip"

/** The front desk: accounts, sign-in, permissions, AI, statistics and the owner's administration page. It holds no health data.
 *  There is exactly one Hub. It checks who is asking, and only then opens that person's own database (member.ts). */
const STEPS = [[
  `CREATE TABLE person(id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, created INTEGER NOT NULL, password TEXT, name TEXT, dob TEXT, username TEXT UNIQUE COLLATE NOCASE, profile_at INTEGER, policy TEXT, policy_at INTEGER, invite TEXT,
   health_at INTEGER, ai INTEGER NOT NULL DEFAULT 0, ai_at INTEGER, ai_weight INTEGER NOT NULL DEFAULT 0, ai_weight_at INTEGER, ai_patterns INTEGER NOT NULL DEFAULT 0, ai_patterns_at INTEGER,
   goal_at INTEGER, plan_at INTEGER, watch_at INTEGER, history_at INTEGER, done_at INTEGER, seen INTEGER, paused_at INTEGER, sunday TEXT, email_at INTEGER)`,
  "CREATE TABLE pin(email TEXT PRIMARY KEY, hash TEXT NOT NULL, expires INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID",
  "CREATE TABLE session(hash TEXT PRIMARY KEY, person TEXT NOT NULL, expires INTEGER NOT NULL) WITHOUT ROWID",
  "CREATE TABLE reset(email TEXT PRIMARY KEY, hash TEXT NOT NULL, expires INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID",
  "CREATE TABLE invite_code(code TEXT PRIMARY KEY, label TEXT, created INTEGER NOT NULL, expires INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE ai(day TEXT, person TEXT, n INTEGER NOT NULL, PRIMARY KEY(day, person)) WITHOUT ROWID",
  "CREATE TABLE admin_open(hash TEXT PRIMARY KEY, until INTEGER NOT NULL) WITHOUT ROWID",
  "CREATE TABLE setting(k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID", "CREATE TABLE secret(k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID",
  "CREATE TABLE log(id INTEGER PRIMARY KEY, at INTEGER NOT NULL, what TEXT NOT NULL, person TEXT)", "CREATE TABLE release(id INTEGER PRIMARY KEY, at INTEGER NOT NULL, version TEXT NOT NULL, was TEXT)",
  "CREATE TABLE active(day TEXT NOT NULL, person TEXT NOT NULL, PRIMARY KEY(day, person)) WITHOUT ROWID", "CREATE TABLE total(day TEXT NOT NULL, what TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY(day, what)) WITHOUT ROWID",
  "CREATE TABLE ask(person TEXT PRIMARY KEY, at INTEGER NOT NULL) WITHOUT ROWID", "CREATE TABLE hit(k TEXT NOT NULL, at INTEGER NOT NULL)", "CREATE INDEX hit_k ON hit(k)",
  "CREATE TABLE journal(id INTEGER PRIMARY KEY, at INTEGER NOT NULL, level TEXT NOT NULL, line TEXT NOT NULL)",
], [
  "ALTER TABLE release ADD COLUMN admin TEXT",                       // the administration page has its own number since 1.0.0
  "ALTER TABLE person ADD COLUMN watch TEXT", "ALTER TABLE person ADD COLUMN watch_bad INTEGER",      // the connected service, and whether it refuses the access. The access itself is with the health data, encrypted
], [
  // the second step of the login: the shared secret (encrypted), one that is not confirmed yet, the last code used, and the digests of the recovery codes
  "ALTER TABLE person ADD COLUMN two TEXT", "ALTER TABLE person ADD COLUMN two_new TEXT", "ALTER TABLE person ADD COLUMN two_last INTEGER", "ALTER TABLE person ADD COLUMN two_codes TEXT",
  "ALTER TABLE person ADD COLUMN idle_at INTEGER",                   // when somebody was told that an unused account will be deleted
], [
  "ALTER TABLE invite_code ADD COLUMN maker TEXT",                   // the member who made this personal invite, or empty after they left. NULL: a code of the owner
], [
  "ALTER TABLE person ADD COLUMN news_at INTEGER",                   // when somebody asked for news by email. NULL: no news
  "CREATE TABLE letter(id INTEGER PRIMARY KEY, at INTEGER NOT NULL, kind TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL, sent INTEGER NOT NULL, failed INTEGER NOT NULL)",      // what the owner wrote, and to how many. Never to whom
], [
  "ALTER TABLE person ADD COLUMN ai_shut TEXT",                      // the service whose data is here and must not go to an AI, whatever the person allowed
], [
  // the welcome email and the reminder to finish the setup: each goes out once. Who had finished before gets no welcome any more
  "ALTER TABLE person ADD COLUMN hello_at INTEGER", "ALTER TABLE person ADD COLUMN nudge_at INTEGER", "UPDATE person SET hello_at=done_at WHERE done_at IS NOT NULL",
  "CREATE TABLE wait(email TEXT PRIMARY KEY, at INTEGER NOT NULL, until INTEGER) WITHOUT ROWID",      // the waiting list: only confirmed addresses. until: a place is kept for them until then
]]
type Person = { hello_at: number | null; ai_shut: string | null; id: string; email: string; created: number; password: string; name: string | null; dob: string | null; username: string | null; profile_at: number | null; policy: string; policy_at: number; invite: string | null; health_at: number | null; ai: number; ai_at: number | null; ai_weight: number; ai_weight_at: number | null; ai_patterns: number; ai_patterns_at: number | null; goal_at: number | null; plan_at: number | null; watch_at: number | null; watch: string | null; watch_bad: number | null; history_at: number | null; two: string | null; two_new: string | null; two_last: number | null; two_codes: string | null; idle_at: number | null; news_at: number | null; done_at: number | null; seen: number | null; paused_at: number | null; sunday: string | null; email_at: number | null }
type O = Record<string, any>
type Job = { at: number; done: boolean; person: string; text?: string; error?: string; truncated?: boolean; chat?: number }
type Ask = { req: Request; path: string; ip: string; q: URLSearchParams; j: O; who?: string }

const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"                   // without the ones people mix up
const EASY = ["password", "passwort", "qwertyuiop", "1234567890", "0123456789", "iloveyou", "letmein", "panafit", "panalabs", "football", "sunshine"]
const RESERVED = ["admin", "administrator", "owner", "support", "help", "coach", "panafit", "panalabs", "anthropic", "claude", "system", "root", "moderator", "security", "null", "undefined"]
const FULL = "The beta is full at the moment.", TAKEN = "The last place was just taken. Go back to join the waiting list."
const ALWAYS = 4102444800                                            // a code works until the owner disables it: 1 January 2100
const GUESTS = 3, LASTS = 14                                        // personal invites for each member until the owner chooses another number, and the days a link works
const OPEN = 3600                                                    // the administration page locks itself after an hour without use
const KEEP_LOG = 14, BACK = 30, IDLE = 730, WARN = 30, KEPT = 7              // days. An account that nobody used for two years is deleted, a month after a warning
const LINES = ["haiku", "sonnet", "opus", "fable"]                   // models, from light to strong

const cleanEmail = (x: unknown) => { const e = String(x ?? "").trim().toLowerCase(); if (e.length > 200 || !/^[^\s@<>"',;:()\\]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(e)) throw new Refuse(400, "That does not look like an email address."); return e }
const cleanCode = (x: unknown) => { const c = String(x ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8); return c.slice(0, 4) + "-" + c.slice(4) }
const newCode = () => cleanCode(Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join(""))
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y) }
const mix = (password: string, salt: string, p: number) => scryptSync(password, Buffer.from(salt, "hex"), 32, { N: 2 ** 15, r: 8, p, maxmem: 64 * 2 ** 20 }).toString("hex")
/** scrypt as strong as OWASP asks: N 2^15, r 8, p 3. Stored as 3$salt$hash. Passwords from before 0.18.0 have no number in front (p 1) and are stored anew at the next login. */
function scramble(password: string, salt = randomBytes(16).toString("hex")) { return `3$${salt}$${mix(password, salt, 3)}` }
const NOBODY = `3$${"0".repeat(32)}$${"0".repeat(64)}`, old = (stored: string) => !stored.startsWith("3$")
/** Takes equally long for an unknown address, so the time does not reveal who has an account. */
function right(password: unknown, stored?: string | null) { const p = typeof password === "string" && password.length <= 200 ? password : "", s = stored || NOBODY
  if (old(s)) { const [salt, hash] = s.split("$") as [string, string]; mix(p, salt, 2); return same(mix(p, salt, 1), hash) }      // the extra round makes it take as long as the others
  return same(scramble(p, s.split("$")[1]), s) && !!stored
}
function goodPassword(x: unknown, email: string) {
  if (typeof x !== "string" || x.length < 10 || x.length > 200) throw new Refuse(400, "Use at least 10 characters for your password.")
  const low = x.toLowerCase()
  if (low === email || new Set(low).size < 4 || tooCommon(low) || EASY.includes(low) || EASY.includes(low.replace(/[^a-z]+$|^[^a-z]+/g, ""))) throw new Refuse(400, "That password is too easy to guess. Try a few random words.")
  return x
}
const HEADERS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer", "Strict-Transport-Security": "max-age=31536000; includeSubDomains", "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'" }
const send = (code: number, body: unknown, more: Record<string, string> = {}) => new Response(body instanceof Uint8Array || typeof body === "string" ? body : JSON.stringify(body), { status: code, headers: { "Content-Type": "application/json", ...HEADERS, ...more } })
const OK = { ok: true }

export class Hub extends DurableObject<Env> {
  db: Db
  use: Usage
  private owner = (this.env.OWNER_EMAIL ?? "").trim().toLowerCase()
  private cookie = this.env.INSECURE_COOKIES === "1" ? "pf" : "__Host-pf"      // "1" is for testing on http only
  private host = new URL(this.env.BASE_URL).host
  private places = Number(this.env.MAX_PEOPLE)
  private hits = new Map<string, number[]>()
  private jobs = new Map<string, Job>()
  private key: Buffer

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    upgrade(ctx.storage, STEPS)
    this.db = new Db(ctx.storage.sql)
    this.use = new Usage(this.db, (ms) => wall(env.TZ, ms))
    if (!this.secret("key")) this.keep("key", randomBytes(32).toString("hex"))
    this.key = Buffer.from(this.secret("key"), "hex")
    ctx.blockConcurrencyWhile(async () => {
      await this.afterRestore()
      const last = this.db.one("SELECT version,admin FROM release ORDER BY id DESC LIMIT 1"), was = last?.version ?? null
      if (was !== VERSION || last?.admin !== ADMIN) { this.db.run("INSERT INTO release(at,version,was,admin) VALUES(?,?,?,?)", now(), VERSION, was, ADMIN); this.write("INFO", `${APP} ${VERSION} runs, admin ${ADMIN}`, { was, "admin was": last?.admin }) }
      if ((await ctx.storage.getAlarm()) === null) await ctx.storage.setAlarm(Date.now() + 5000)
    })
  }

  // ---------------------------------------------------------------- small helpers
  private setting<T = any>(k: string): T | null { const r = this.db.one("SELECT v FROM setting WHERE k=?", k); return r ? JSON.parse(r.v) : null }
  private set(k: string, v: unknown) { this.db.run("INSERT INTO setting(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", k, JSON.stringify(v)) }
  /** Keys that no page, download or log ever shows. */
  private secret(k: string): string { return this.db.one("SELECT v FROM secret WHERE k=?", k)?.v ?? "" }
  private keep(k: string, v: string) { if (v) this.db.run("INSERT INTO secret(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", k, v); else this.db.run("DELETE FROM secret WHERE k=?", k) }
  private digest(s: string) { return createHmac("sha256", this.key).update(s).digest("hex") }
  /** Stands for a member in the debug log. It cannot be turned back into the account without the server's key. */
  private tag(pid: string) { return this.digest("log " + pid).slice(0, 6) }
  private today() { return wall(this.env.TZ).date }
  private member(pid: string) { return inside(this.env.MEMBER, this.env).getByName(pid) }
  private keeper() { return inside(this.env.KEEPER, this.env).getByName("keeper") }
  private aiKey() { return this.secret("ai_key") || this.env.ANTHROPIC_API_KEY || "" }
  /** AI sends health data out of the EU. In Cyprus the data protection commissioner must hear of that first, so it works for other members only after the owner said that this is done. */
  private aiFor(p?: Person) { return !!p && !p.ai_shut && !!this.aiKey() && (p.email === this.owner || !!this.setting("ai_told")) }
  private person(id: string) { return this.db.one<Person>("SELECT * FROM person WHERE id=?", id) }
  /** The owner's log. A member is kept as a number, so nothing about them stays after they leave. */
  private note(what: string, pid: string | null = null) { this.db.run("INSERT INTO log(at,what,person) VALUES(?,?,?)", now(), what, pid) }
  /** The debug log. Never written here: names, email addresses, invite codes, internet addresses, health values, or what somebody typed. */
  private write(level: "INFO" | "WARN" | "ERROR" | "DEBUG", what: string, more: O = {}) {
    const line = what.replace(/\s*\n\s*/g, " | ") + Object.entries(more).filter(([, v]) => v !== null && v !== undefined && v !== "").map(([k, v]) => ` ${k}=${v}`).join("")
    console.log(level, line)
    this.db.run("INSERT INTO journal(at,level,line) VALUES(?,?,?)", now(), level, line)
  }
  /** The kind of error and the way through the code. The text of an error can hold what somebody typed, so it is only kept for kinds where it cannot. */
  private oops(e: unknown, where: string) {
    const x = e instanceof Error ? e : new Error("unknown"), safe = x instanceof TypeError || x instanceof ReferenceError || /SQLITE|no such|jurisdiction|Durable Object/i.test(x.message)
    const way = (x.stack ?? "").split("\n").slice(1, 7).map((l) => l.trim().replace(/^at /, "").replace(/\(?[^\s(]*\/([^/\s)]+)\)?$/, "$1")).join(" > ")
    this.write("ERROR", `${where}: ${x.name}${safe ? ": " + x.message.slice(0, 300) : ""} | ${way}`)
  }
  /** Limits on passwords and codes are kept in the database, so they also hold when Cloudflare moves or restarts this object. */
  private limit(k: string, n: number, seconds: number, msg = "Too many tries. Wait a little and try again.") {
    const t = now()
    if (/^(two|login|reset|invite|admin|password|ask|key|owner|restore|pin)/.test(k)) {
      const h = this.digest("hit " + k)
      if (this.db.one("SELECT COUNT(*) c FROM hit WHERE k=? AND at>?", h, t - seconds).c >= n) throw new Refuse(429, msg)
      this.db.run("INSERT INTO hit(k,at) VALUES(?,?)", h, t)
    } else {
      const h = (this.hits.get(k) ?? []).filter((x) => x > t - seconds)
      if (h.length >= n) throw new Refuse(429, msg)
      if (this.hits.size > 20000) this.hits.clear()
      this.hits.set(k, [...h, t])
    }
  }
  /** One more use of a part of the app, without saying whose. The owner's own use is left out. */
  private did(p: Person, what: string, n = 1) { if (p.email !== this.owner) this.use.add(what, n) }

  // ---------------------------------------------------------------- accounts
  private signIn(pid: string, keep: unknown) {
    const token = randomBytes(32).toString("base64url")
    this.db.run("INSERT INTO session(hash,person,expires) VALUES(?,?,?)", this.digest(token), pid, now() + (keep === true ? 90 * DAY : DAY))
    return send(200, { me: this.me(this.person(pid)!) }, { "Set-Cookie": `${this.cookie}=${token}; Path=/; HttpOnly; SameSite=Lax${this.cookie === "pf" ? "" : "; Secure"}${keep === true ? `; Max-Age=${90 * DAY}` : ""}` })
  }
  private gone() { return { "Set-Cookie": `${this.cookie}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${this.cookie === "pf" ? "" : "; Secure"}` } }
  private full() { return this.db.one("SELECT COUNT(*) c FROM person").c >= this.places }
  /** The owner's own code is a secret in Cloudflare, so only somebody with access to the account there knows it. Each one works once. */
  private ownerCode(code: string) { const c = this.env.OWNER_CODE ? cleanCode(this.env.OWNER_CODE) : ""; return c.length === 9 && same(this.digest(c), this.digest(code)) && this.secret("owner_code") !== this.digest(c) }
  /** What somebody without an account can do now. With emails on, everybody can join until the places are taken, because each address is confirmed. Without emails nothing proves an address, so a code from the owner is needed. */
  private door() { return { door: this.setting("join_off") ? "off" : this.mailing() ? (this.room() ? "open" : "full") : this.full() ? "full" : "code", list: this.mailing(), places: this.places } }
  /** Whether a place is free that nobody on the waiting list is ahead of. */
  private room() { const q = this.db.one("SELECT COUNT(*) c FROM wait WHERE until IS NULL OR until>?", now()).c; return this.db.one("SELECT COUNT(*) c FROM person").c + q < this.places }
  private place(email: string) { return this.digest("place " + email).slice(0, 40) }
  private waitOff(email: string) { return this.digest("wait " + email).slice(0, 40) }
  /** Free places go to the first people on the waiting list, who have a week to take them. */
  private async offer() {
    if (!this.mailing() || this.setting("join_off")) return
    this.db.run("DELETE FROM wait WHERE until<?", now())
    for (;;) {
      const held = this.db.one("SELECT COUNT(*) c FROM wait WHERE until IS NOT NULL").c, next = this.db.one("SELECT email FROM wait WHERE until IS NULL ORDER BY at,email LIMIT 1")
      if (!next || this.db.one("SELECT COUNT(*) c FROM person").c + held >= this.places) return
      this.db.run("UPDATE wait SET until=? WHERE email=?", now() + KEPT * DAY, next.email)      // before the email leaves, so nobody else gets this place
      if (await this.mail(next.email, placeMail(this.env.BASE_URL, this.place(next.email), this.waitOff(next.email), KEPT))) { this.db.run("UPDATE wait SET until=NULL WHERE email=?", next.email); return }
      this.write("INFO", "offered a place to the waiting list")
    }
  }
  /** The waiting list: first a code to confirm the address, then a place in the line. The answer never says whether an address is known. */
  private async wait(a: Ask) {
    const email = cleanEmail(a.j.email), d = this.door()
    this.limit("invite:" + a.ip, 30, 3600)
    if (!d.list) throw new Refuse(400, `There is no waiting list at the moment. Write to ${this.env.MAIL_HELP}.`)
    if (d.door === "open") throw new Refuse(409, "Good news: there is a free place now. Go back and create your account.")
    const known = !!this.db.one("SELECT 1 FROM person WHERE email=?", email), on = this.db.one("SELECT until FROM wait WHERE email=?", email), base = this.env.BASE_URL
    if (a.j.pin === undefined) { await this.sendPin(a, email, known ? knownMail(base) : on ? (on.until > now() ? placeMail(base, this.place(email), this.waitOff(email), Math.max(1, Math.ceil((on.until - now()) / DAY))) : waitMail(base, this.waitOff(email))) : undefined); return { pin: true } }
    this.limit("reset:" + a.ip, 40, 3600); this.checkPin(email, a.j.pin)
    if (known || on) return OK
    if (this.db.one("SELECT COUNT(*) c FROM wait").c >= 1000) throw new Refuse(400, "The waiting list is full too. Try again in a few weeks.")
    this.db.run("DELETE FROM pin WHERE email=?", email); this.db.run("INSERT INTO wait(email,at) VALUES(?,?)", email, now())
    this.ctx.waitUntil(this.mail(email, waitMail(base, this.waitOff(email))).then(() => this.offer()))
    return { ...OK, line: this.db.one("SELECT COUNT(*) c FROM wait WHERE until IS NULL").c }
  }
  private leaveList(t: unknown) {
    if (typeof t !== "string" || !/^[0-9a-f]{40}$/.test(t)) throw new Refuse(400, "This link is not complete. Open it from the email again.")
    for (const r of this.db.rows("SELECT email FROM wait")) if (same(this.waitOff(r.email), t)) this.db.run("DELETE FROM wait WHERE email=?", r.email)
    this.ctx.waitUntil(this.offer())
  }
  /** Whether this address may join, checked before a password is asked for and again when the account is made. known: it has an account, which only its mailbox learns. */
  private mayJoin(a: Ask): { email: string; code: string; mine: boolean; known: boolean; ask?: boolean } {
    const email = cleanEmail(a.j.email), mine = !!this.owner && email === this.owner
    this.limit("invite:" + a.ip, 30, 3600)
    if (this.mailing()) {
      const known = !!this.db.one("SELECT 1 FROM person WHERE email=?", email)
      if (this.setting("join_off")) throw new Refuse(409, `${APP} is not taking new members at the moment.`)
      const kept = typeof a.j.place === "string" && same(this.place(email), a.j.place) && !!this.db.one("SELECT 1 FROM wait WHERE email=? AND until>?", email, now())
      if (!kept && !this.room()) throw new Refuse(409, a.j.place ? "No place is kept for this address any more. Use the address from the waiting list, or join the list again." : a.j.pin ? TAKEN : FULL)
      if (!mine || known) return { email, code: "", mine: false, known }
      if (!a.j.invite) return { email, code: "", mine, known, ask: true }      // the owner's own first account still needs the code from Cloudflare
    }
    const code = cleanCode(a.j.invite)
    if (mine) this.limit("owner", 60, 3600)
    if (this.setting("join_off") && !mine) throw new Refuse(400, `${APP} is not taking new members at the moment.`)
    if (mine ? !this.ownerCode(code) : !this.usable(code)) { this.use.add("on:wrong"); throw new Refuse(400, "That invite code is not valid. Check it, or ask the person who gave it to you.") }
    if (this.db.one("SELECT 1 FROM person WHERE email=?", email)) throw new Refuse(400, "There is already an account with this email. Log in instead.")
    if (this.full()) throw new Refuse(400, FULL)
    return { email, code, mine, known: false }
  }
  /** A code of the owner works until it is disabled. A personal invite works once, for two weeks, and only while its maker is an active member and members may invite. */
  private usable(code: string) {
    const c = this.db.one("SELECT i.maker,i.used,i.expires,p.paused_at,p.id FROM invite_code i LEFT JOIN person p ON p.id=i.maker WHERE i.code=?", code), open = !!c && c.expires > now()
    if (!c || c.maker === null) return open
    if (c.used) throw new Refuse(400, "That invite was already used. Each one is for one person.")
    return open && !!c.id && !c.paused_at && this.guests() > 0
  }
  private guests(): number { return this.setting<number>("guests") ?? GUESTS }
  /** What a member sees of the own invites: whether a link was used, never by whom. */
  private invites(p: Person) {
    const t = now(), l = this.db.rows("SELECT code,created,expires,used FROM invite_code WHERE maker=? AND (used>0 OR expires>?) ORDER BY used,created DESC,rowid DESC", p.id, t), most = this.guests()
    return { most, left: Math.max(0, most - l.length), days: LASTS, closed: this.setting("join_off") ? "off" : this.full() ? "full" : "", list: l.map((c) => (c.used ? { used: true, made: c.created } : { code: c.code, made: c.created, until: c.expires })) }
  }
  private invite(p: Person, j: O) {
    if (j.drop !== undefined) { if (!this.db.run("DELETE FROM invite_code WHERE code=? AND maker=? AND used=0", cleanCode(j.drop), p.id)) throw new Refuse(400, "That invite was already used or has ended."); return }
    if (j.make !== true) throw new Refuse(400, "Bad request")
    if (!p.done_at) throw new Refuse(403, "Finish setting up your account first.")
    const v = this.invites(p)
    if (v.closed) throw new Refuse(400, v.closed === "full" ? "The beta is full at the moment." : `${APP} is not taking new members at the moment.`)
    if (!v.left) throw new Refuse(400, v.most ? "You have no invites left." : "Members cannot invite at the moment.")
    this.limit("invites:" + p.id, 20, DAY, "That is enough for today. Continue tomorrow.")
    this.db.run("INSERT INTO invite_code(code,label,created,expires,maker) VALUES(?,?,?,?,?)", newCode(), "", now(), now() + LASTS * DAY, p.id); this.did(p, "do:invite")
  }
  /** Somebody leaves: their open invites end, and nothing says any more who invited the others. */
  private orphans(pid: string) { this.db.run("DELETE FROM invite_code WHERE maker=? AND used=0", pid); this.db.run("UPDATE invite_code SET maker='' WHERE maker=?", pid) }
  // Emails are a switch of the owner. Off: an invite code is enough, and the owner helps with a forgotten password. On: addresses are confirmed, and members help themselves.
  private mailing() { return !!this.setting("mail") && !!this.env.EMAIL }
  /** Sends one email. The debug log says that it happened and why it failed, never to whom. */
  private async mail(to: string, m: Letter, off = "") {
    try { await deliver(this.env, to, m, off); this.set("mail_bad", null); this.use.add("mail"); return "" }
    catch (e) { const t = why(e); this.set("mail_bad", { at: now(), why: t }); this.write("ERROR", "email: " + t); return t }
  }
  /** An email about somebody's own account, sent beside the answer. Only to a confirmed address: another one could belong to a stranger. The owner's address comes from Cloudflare. */
  private tell(p: Person, m: Letter) { if (this.mailing() && (p.email_at || p.email === this.owner)) this.ctx.waitUntil(this.mail(p.email, { hello: greeting(p.name), ...m })) }
  /** Sends the owner one of the emails that go out by themselves, or all of them, with made-up codes. Works before emails are switched on. */
  private async system(id: unknown, boss: Person): Promise<O> {
    const l = AUTO.filter((x) => id === "all" || x.id === id)
    if (!l.length) throw new Refuse(400, "Bad request")
    this.limit(id === "all" ? "key-system" : "key-letter", id === "all" ? 6 : 30, 3600, "Too many tests. Wait an hour.")
    for (const x of l) { const m = x.make(this.env.BASE_URL), bad = await this.mail(boss.email, { ...(x.hello ? { hello: greeting(boss.name) } : {}), ...m, subject: "[Test] " + m.subject }); if (bad) throw new Refuse(400, bad) }
    return { mailed: { sent: l.length, failed: 0 } }
  }
  // ---------------------------------------------------------------- what the owner writes to members
  /** note: something members have to know, to everybody. news: only to those who asked for it. one: to one member. Only confirmed addresses, so nobody else gets it. */
  private readers(kind: string, id = ""): Person[] {
    return this.db.rows<Person>("SELECT * FROM person WHERE email_at IS NOT NULL AND paused_at IS NULL AND email<>? ORDER BY created", this.owner).filter((p) => (kind === "news" ? !!p.news_at : kind === "one" ? p.id === id : kind === "note"))
  }
  /** Lets somebody stop the news from an email, without logging in. It cannot be turned into an account or an address. */
  private stopper(pid: string) { return this.digest("news " + pid).slice(0, 40) }
  private async letter(j: O, boss: Person): Promise<O> {
    const x = { subject: words(j.subject).slice(0, 200), text: String(j.text ?? "").slice(0, 6000), label: words(j.label).slice(0, 80), link: String(j.link ?? "").trim().slice(0, 1000) }, kind = String(j.kind), bad = wrong(x)
    if (!["note", "news", "one"].includes(kind)) throw new Refuse(400, "Bad request")
    if (bad) throw new Refuse(400, bad)
    if (!this.mailing()) throw new Refuse(400, "Switch on emails to members first, on the Overview page.")
    const make = (p: Person, test = false): [Letter, string] => { const stop = kind === "news" ? this.stopper(p.id) : ""; return [{ subject: (test ? "[Test] " : "") + x.subject, hello: greeting(p.name), body: x.text, ...(x.label ? { button: [x.label, x.link] as [string, string] } : {}), why: WHY[kind === "news" ? "news" : "note"], ...(stop ? { stop: `${this.env.BASE_URL}/#news-off-${stop}` } : {}) }, stop && !test ? `${this.env.BASE_URL}/api/news-off?t=${stop}` : ""] }
    if (j.test === true) { this.limit("key-letter", 30, 3600, "Too many tests. Wait an hour."); const why = await this.mail(boss.email, make(boss, true)[0]); if (why) throw new Refuse(400, why); return {} }
    const key = String(j.key ?? ""), last = this.setting<O>("letter_last")
    if (!/^[\w-]{8,60}$/.test(key)) throw new Refuse(400, "Bad request")
    if (last?.key === key) return { mailed: last.r }                // the answer got lost on the way and the page asked again: nobody gets it twice
    const to = this.readers(kind, String(j.id ?? ""))
    if (!to.length) throw new Refuse(400, kind === "one" ? "This member cannot get emails: the address is not confirmed, or the account is paused." : kind === "news" ? "No member has asked for news yet." : "No member can get emails yet. Only confirmed addresses do.")
    this.limit("key-letters", 10, DAY, "That is 10 emails today. Continue tomorrow.")
    const r = { sent: 0, failed: 0 }; this.set("letter_last", { key, r })      // before the first one leaves
    for (const p of to) if (await this.mail(p.email, ...make(p))) r.failed++; else r.sent++
    this.set("letter_last", { key, r })
    this.db.run("INSERT INTO letter(at,kind,subject,body,sent,failed) VALUES(?,?,?,?,?,?)", now(), kind, x.subject, x.text, r.sent, r.failed)
    this.note(kind === "one" ? "Wrote an email to" : `Sent ${kind === "news" ? "news" : "an email"} to ${r.sent} ${r.sent === 1 ? "member" : "members"}`, kind === "one" ? to[0]!.id : null)
    return { mailed: r }
  }
  private newsOff(t: unknown) {
    if (typeof t !== "string" || !/^[0-9a-f]{40}$/.test(t)) throw new Refuse(400, "This link is not complete. Open it from the email again.")
    for (const p of this.db.rows("SELECT id FROM person WHERE news_at IS NOT NULL")) if (same(this.stopper(p.id), t)) this.db.run("UPDATE person SET news_at=NULL WHERE id=?", p.id)
  }
  /** instead: another email than the code, for an address that is known already. A code that nobody gets is stored all the same, so the page behaves alike. */
  private async sendPin(a: Ask, email: string, instead?: Letter) {
    const later = "That is enough codes for now. Look in your spam folder, or try again in an hour."
    this.limit("pin:" + a.ip, 15, 3600, later); this.limit("pin@" + email, 5, 3600, later); this.limit("pins", 200, DAY, "Too many people are signing up at the moment. Try again tomorrow.")      // the whole day together, so nobody can use up our emails
    const pin = String(randomInt(1e6)).padStart(6, "0")
    this.db.run("INSERT INTO pin(email,hash,expires,tries) VALUES(?,?,?,0) ON CONFLICT(email) DO UPDATE SET hash=excluded.hash,expires=excluded.expires,tries=0", email, this.digest(email + pin), now() + 1800)
    if (await this.mail(email, instead ?? pinMail(pin))) throw new Refuse(503, `We could not send the email. Try again later, or write to ${this.env.MAIL_HELP}.`)
  }
  private checkPin(email: string, x: unknown) {
    const pin = String(x ?? "").replace(/\D/g, ""), r = this.db.one("SELECT * FROM pin WHERE email=?", email)
    if (!r || r.expires < now() || r.tries >= 5) throw new Refuse(400, "That code has expired. Ask for a new one.")
    if (!same(r.hash, this.digest(email + pin))) { this.db.run("UPDATE pin SET tries=tries+1 WHERE email=?", email); throw new Refuse(400, "That code is not right. Check the newest email.") }
  }
  private join(a: Ask) {
    const { email, code, mine, known } = this.mayJoin(a), checked = this.mailing() && !mine      // the owner's code comes from Cloudflare, and must work even when emails do not
    if (checked) this.checkPin(email, a.j.pin)
    if (known) throw new Refuse(400, "There is already an account with this email. Log in instead.")
    if (mine && !code) throw new Refuse(400, "Enter your code from Cloudflare.")
    if (a.j.policy !== true) throw new Refuse(400, "Confirm the terms of use and the privacy policy.")
    const password = scramble(goodPassword(a.j.password, email)), t = now(), pid = randomBytes(16).toString("hex")
    if (mine) this.keep("owner_code", this.digest(code)); else if (code) this.db.run("UPDATE invite_code SET used=used+1,expires=CASE WHEN maker IS NULL THEN expires ELSE ? END WHERE code=?", t, code)      // a personal invite is for one person
    this.db.run("INSERT INTO person(id,email,created,seen,password,policy,policy_at,invite,email_at) VALUES(?,?,?,?,?,?,?,?,?)", pid, email, t, t, password, POLICY, t, mine ? null : code, checked ? t : null); this.db.run("DELETE FROM wait WHERE email=?", email)
    if (a.j.news === true) this.db.run("UPDATE person SET news_at=? WHERE id=?", t, pid)
    this.db.run("DELETE FROM pin WHERE email=?", email)
    this.use.visit(pid, mine)
    return this.signIn(pid, a.j.remember)
  }
  private login(a: Ask) {
    const email = cleanEmail(a.j.email)
    this.limit("login:" + a.ip, 30, 900); this.limit(`login:${a.ip}:${email}`, 8, 900); this.limit("login@" + email, 40, 3600)
    const p = this.db.one<Person>("SELECT * FROM person WHERE email=?", email)
    if (!right(a.j.password, p?.password)) { this.write("INFO", "login refused", { member: p ? this.tag(p.id) : "unknown" }); throw new Refuse(400, "That email or password is not right.") }
    if (p!.paused_at) throw new Refuse(400, `This account is paused. Write to ${this.env.MAIL_HELP}.`)
    if (old(p!.password)) this.db.run("UPDATE person SET password=? WHERE id=?", scramble(a.j.password), p!.id)
    if (p!.two && !this.second(p!, a.j.code2)) return send(200, { code2: true })
    this.db.run("DELETE FROM ask WHERE person=?", p!.id)              // remembered it after all
    return this.signIn(p!.id, a.j.remember)
  }
  private resetCode(email: string, seconds = DAY) {
    const code = newCode()
    this.db.run("INSERT INTO reset(email,hash,expires,tries) VALUES(?,?,?,0) ON CONFLICT(email) DO UPDATE SET hash=excluded.hash,expires=excluded.expires,tries=0", email, this.digest(email + code), now() + seconds)
    return code
  }
  /** Somebody forgot their password. A confirmed address gets a link. Otherwise the owner sees the request, because a mistyped address can belong to a stranger.
   *  The answer is the same, and as quick, for an address without an account. */
  private forgot(a: Ask) {
    this.limit("ask:" + a.ip, 6, 3600)
    const email = cleanEmail(a.j.email), p = this.db.one("SELECT id,email_at FROM person WHERE email=? AND paused_at IS NULL", email)
    this.limit("ask@" + email, 5, 3600)
    const owner = () => { if (p) this.db.run("INSERT INTO ask(person,at) VALUES(?,?) ON CONFLICT(person) DO UPDATE SET at=excluded.at", p.id, now()) }
    if (p?.email_at && this.mailing()) this.ctx.waitUntil(this.mail(email, resetMail(this.resetCode(email, 3600), this.env.BASE_URL)).then((bad) => { if (bad) owner() })); else owner()
  }
  private reset(a: Ask) {
    const email = cleanEmail(a.j.email), code = cleanCode(a.j.code), wrong = new Refuse(400, "That reset code is wrong or has expired. Check it, or ask for a new one.")
    this.limit("reset:" + a.ip, 15, 3600)
    const p = this.db.one<Person>("SELECT * FROM person WHERE email=? AND paused_at IS NULL", email), mine = !!p && email === this.owner && this.ownerCode(code)      // a new OWNER_CODE in Cloudflare also opens the owner's own account
    if (!mine) {
      const r = this.db.one("SELECT * FROM reset WHERE email=?", email)
      if (!r || r.expires < now() || r.tries >= 5) throw wrong
      this.db.run("UPDATE reset SET tries=tries+1 WHERE email=?", email)
      if (!same(r.hash, this.digest(email + code)) || !p) throw wrong
      if (p.two) { goodPassword(a.j.password, email); if (!this.second(p, a.j.code2)) { this.db.run("UPDATE reset SET tries=tries-1 WHERE email=?", email); return send(200, { code2: true }) } }      // a link by email alone does not get past the second step
    } else this.limit("owner", 60, 3600)
    const password = scramble(goodPassword(a.j.password, email))
    if (mine) { this.keep("owner_code", this.digest(code)); this.twoOff(p!.id) }      // whoever can set this code in Cloudflare has already passed the second step there
    this.db.run("DELETE FROM reset WHERE email=?", email); this.db.run("UPDATE person SET password=? WHERE id=?", password, p!.id)
    this.db.run("DELETE FROM session WHERE person=?", p!.id); this.db.run("DELETE FROM ask WHERE person=?", p!.id); this.tell(p!, passwordMail(this.env.BASE_URL))
    return this.signIn(p!.id, a.j.remember)
  }
  // ---------------------------------------------------------------- the second step of the login
  /** A code from an app like Google Authenticator, or one of the recovery codes. Each works once. Nothing typed yet: false, so the page asks for it. */
  private second(p: Person, typed: unknown): boolean {
    const t = String(typed ?? "").toUpperCase().replace(/[^A-Z0-9]/g, ""), wrong = new Refuse(400, "That code is not right. Use the newest one from your app, or a recovery code.")
    if (!t) return false
    this.limit("two:" + p.id, 8, 900)
    if (/^\d{6}$/.test(t)) {
      const n = steps32(this.unseal("two " + p.id, p.two!), t, now())
      if (!n || n <= (p.two_last ?? 0)) throw wrong
      this.db.run("UPDATE person SET two_last=? WHERE id=?", n, p.id); return true
    }
    const l: string[] = JSON.parse(p.two_codes ?? "[]"), h = this.digest(p.id + cleanCode(t)), left = l.filter((x) => !same(x, h))
    if (left.length === l.length) throw wrong
    this.db.run("UPDATE person SET two_codes=? WHERE id=?", JSON.stringify(left), p.id); return true
  }
  private twoOff(id: string) { this.db.run("UPDATE person SET two=NULL,two_new=NULL,two_last=NULL,two_codes=NULL WHERE id=?", id) }
  /** Switching it on: the password, then a first code from the app. Switching it off: the password. */
  private two(p: Person, j: O, token: string): O {
    this.limit("two:" + p.id, 12, 900)
    if (j.code !== undefined) {
      const n = p.two_new ? steps32(this.unseal("two " + p.id, p.two_new), String(j.code).replace(/\D/g, ""), now()) : 0
      if (!n) throw new Refuse(400, "That code is not right. Use the newest one from your app, and check that the clock of your phone is set automatically.")
      const codes = Array.from({ length: 8 }, newCode)
      this.db.run("UPDATE person SET two=two_new,two_new=NULL,two_last=?,two_codes=? WHERE id=?", n, JSON.stringify(codes.map((c) => this.digest(p.id + c))), p.id)
      this.db.run("DELETE FROM session WHERE person=? AND hash<>?", p.id, token); this.tell(p, twoMail(this.env.BASE_URL, true)); return { codes }
    }
    if (!right(j.password, p.password)) throw new Refuse(400, "That password is not right.")
    if (j.off === true) { this.twoOff(p.id); if (p.two) this.tell(p, twoMail(this.env.BASE_URL, false)); return {} }
    const s = fresh32(); this.db.run("UPDATE person SET two_new=? WHERE id=?", this.seal("two " + p.id, s), p.id)
    return { secret: s, link: link32(s, p.email) }
  }
  private age(dob: string) { const t = this.today(); return Number(t.slice(0, 4)) - Number(dob.slice(0, 4)) - (t.slice(5) < dob.slice(5) ? 1 : 0) }
  private step(p: Person) { return p.policy !== POLICY ? "policy" : !p.profile_at ? "about" : !p.health_at ? "consent" : !p.goal_at ? "goal" : !p.plan_at ? "plan" : !p.done_at ? "watch" : "ready" }
  private me(p: Person) {
    return { email: p.email, name: p.name, username: p.username, dob: p.dob, age: p.dob ? this.age(p.dob) : null, health: !!p.health_at, ai: !!p.ai, aiWeight: !!(p.ai && p.ai_weight), aiPatterns: !!(p.ai && p.ai_patterns), aiReady: this.aiFor(p), aiShut: p.ai_shut ?? "", step: this.step(p),
      watch: !!p.watch, tracker: p.watch ?? "", trackers: this.open(p), trackerBad: !!p.watch_bad, history: !!p.history_at, owner: p.email === this.owner, emailOk: !!p.email_at, two: !!p.two, twoLeft: p.two ? JSON.parse(p.two_codes ?? "[]").length : 0, mail: this.mailing(), notice: this.setting("notice") || "", version: VERSION, invites: this.mailing() ? null : this.guests() || this.db.one("SELECT 1 FROM invite_code WHERE maker=? AND used>0", p.id) ? this.invites(p).left : null, since: wall(this.env.TZ, p.created * 1000).date, news: !!p.news_at }
  }
  private nameProblem(u: string, pid: string) {
    if (!/^[A-Za-z0-9_]{3,20}$/.test(u)) return "Use 3 to 20 letters, numbers or underscores."
    return RESERVED.includes(u.toLowerCase()) || this.db.one("SELECT 1 FROM person WHERE username=? AND id<>?", u, pid) ? `@${u} is taken.` : ""
  }
  private profile(p: Person, j: O) {
    const name = words(j.name).slice(0, 60), u = String(j.username ?? "").trim().replace(/^@+/, ""), [y, m, d] = [j.year, j.month, j.day].map(Number)
    if (!name) throw new Refuse(400, "Enter your name.")
    const dob = [y, m, d].every(Number.isInteger) && y! >= 1000 && y! <= 9999 ? `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : "", real = dob && !isNaN(Date.parse(dob + "T00:00:00Z")) && new Date(dob + "T00:00:00Z").toISOString().startsWith(dob), years = real ? this.age(dob) : -1
    if (years < 0 || years > 110) throw new Refuse(400, "Check your date of birth.")
    if (years < 18) throw new Refuse(403, `${APP} is only for people aged 18 or older.`)      // nothing from this form is stored
    const bad = this.nameProblem(u, p.id)
    if (bad) throw new Refuse(400, bad)
    this.db.run("UPDATE person SET name=?,dob=?,username=?,profile_at=COALESCE(profile_at,?) WHERE id=?", name, dob, u, now(), p.id)
  }
  private async consent(p: Person, j: O) {
    const t = now()
    if (j.health === false) {                                       // withdrawing consent removes the data at once
      await this.keeper().gone(p.id, "health")
      this.db.run("UPDATE person SET health_at=NULL,ai=0,ai_weight=0,ai_patterns=0,ai_at=?,goal_at=NULL,plan_at=NULL,watch_at=NULL,watch=NULL,watch_bad=NULL,ai_shut=NULL,history_at=NULL,done_at=NULL,sunday=NULL WHERE id=?", t, p.id)
      await this.leave(p.id); await this.member(p.id).wipe()
      return
    }
    if (j.health === true && !p.health_at) this.db.run("UPDATE person SET health_at=? WHERE id=?", t, p.id)
    else if (!p.health_at) throw new Refuse(400, `${APP} cannot work without your permission to store and analyse your health data.`)
    if (typeof j.ai === "boolean" && j.ai !== !!p.ai) this.db.run("UPDATE person SET ai=?,ai_at=?,ai_weight=ai_weight*?,ai_patterns=ai_patterns*? WHERE id=?", j.ai, t, j.ai, j.ai, p.id)
    if (typeof j.aiWeight === "boolean") this.db.run("UPDATE person SET ai_weight=?*ai,ai_weight_at=? WHERE id=?", j.aiWeight, t, p.id)
    if (typeof j.aiPatterns === "boolean") this.db.run("UPDATE person SET ai_patterns=?*ai,ai_patterns_at=? WHERE id=?", j.aiPatterns, t, p.id)
  }
  private async onboard(p: Person, j: O) {
    const col = ({ goal: "goal_at", plan: "plan_at", done: "done_at" } as Record<string, string>)[String(j.step)]
    if (!col) throw new Refuse(400, "Bad request")
    if (j.step === "goal") { const bad = await this.member(p.id).state(Object.fromEntries(["goal", "event", "sports", "days", "limit", "around"].filter((k) => k in j).map((k) => [k, j[k]]))); if (bad) throw new Refuse(400, bad) }
    this.db.run(`UPDATE person SET ${col}=COALESCE(${col},?) WHERE id=?`, now(), p.id)
    if (j.step === "done" && !p.hello_at) { this.db.run("UPDATE person SET hello_at=? WHERE id=?", now(), p.id); this.tell(p, welcomeMail(this.env.BASE_URL, p.watch ? "on" : this.open(p).length ? "open" : "none")) }
  }
  /** Returns whether there was still an account to delete. */
  private async remove(pid: string): Promise<boolean> {
    await this.keeper().gone(pid, "all")
    const p = this.person(pid)
    for (const t of ["session", "ai", "active", "ask"]) this.db.run(`DELETE FROM ${t} WHERE person=?`, pid)
    const was = this.db.run("DELETE FROM person WHERE id=?", pid) > 0; this.orphans(pid)
    if (p) this.db.run("DELETE FROM reset WHERE email=?", p.email)
    await this.leave(pid); await this.member(pid).wipe(); if (was) this.ctx.waitUntil(this.offer()); return was
  }

  // ---------------------------------------------------------------- AI
  /** The coach can use another model than the plans and the Sunday insights. */
  private modelFor(kind: string): string { return this.setting("models")?.[kind === "coach" ? "coach" : "rest"] || this.env.CLAUDE_MODEL }
  private priceOf(model: string): [number, number] | null { return this.setting("prices")?.[model] ?? PRICES[model] ?? null }
  private anthropic(path: string, key: string, body?: O, wait = 300) {
    return fetch((this.env.CLAUDE_BASE || "https://api.anthropic.com") + path, { method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined, headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01", "User-Agent": "panafit/" + VERSION }, signal: AbortSignal.timeout(wait * 1000) })
  }
  /** A short question from the administration page. Every problem comes back as a sentence the owner can act on. */
  private async askAnthropic(path: string, key: string, body?: O, wait = 30): Promise<O> {
    let r: Response
    try { r = await this.anthropic(path, key, body, wait) } catch { throw new Refuse(400, "Anthropic could not be reached. Try again later.") }
    if (r.ok) try { return await r.json() } catch { throw new Refuse(400, "Anthropic answered something unexpected. Try again later.") }
    this.write("WARN", `Anthropic said ${r.status} to ${path.split("?")[0]}`)
    throw new Refuse(400, ({ 401: "Anthropic does not accept this key. Copy it again from the Claude Console.", 403: "This key may not do that. Check its permissions in the Claude Console.", 404: "This key cannot use that model.", 400: "Anthropic refused the test. Check the credit and the limits in the Claude Console.", 429: "Anthropic's limit is reached. Try again in a minute." } as Record<number, string>)[r.status] ?? "Anthropic has a problem at the moment. Try again later.")
  }
  /** What this key can use, straight from Anthropic, newest first within each line. */
  private async models() {
    if (!this.aiKey()) throw new Refuse(400, "Add your Anthropic key first.")
    this.limit("models", 60, 3600)
    const l = ((await this.askAnthropic("/v1/models?limit=100", this.aiKey())).data ?? []) as O[]
    return l.flatMap((m) => { const line = /^claude-(?:[\d-]+-)?([a-z]+)/.exec(String(m.id))?.[1] ?? ""; return LINES.includes(line) && (m.lifecycle ?? "active") === "active" ? [{ id: String(m.id), name: String(m.display_name || m.id).slice(0, 60), line, made: String(m.created_at ?? ""), price: this.priceOf(m.id) }] : [] })
      .sort((a, b) => LINES.indexOf(a.line) - LINES.indexOf(b.line) || (a.made < b.made ? 1 : a.made > b.made ? -1 : 0))
  }
  private async claude(pid: string, prompt: string, kind: string, part?: (t: string) => void): Promise<{ text?: string; truncated?: boolean; error?: string }> {
    const key = this.aiKey(), today = this.today(), p = this.person(pid)
    if (!key || !p) return { error: "The coach is not available yet." }
    if (p.ai_shut) return { error: `${p.ai_shut} does not allow its data to go to an AI, so the coach is off for you.` }
    if (key && !this.aiFor(p)) return { error: "The coach is not available yet." }
    if (this.setting("ai_off")) return { error: "AI is switched off for everybody at the moment." }
    if ((this.db.one("SELECT n FROM ai WHERE day=? AND person=?", today, pid)?.n ?? 0) >= Number(this.env.AI_PER_PERSON_PER_DAY) || (this.db.one("SELECT SUM(n) s FROM ai WHERE day=?", today).s ?? 0) >= Number(this.env.AI_TOTAL_PER_DAY)) return { error: "The daily limit for AI answers is reached. It resets at midnight." }
    this.db.run("INSERT INTO ai(day,person,n) VALUES(?,?,1) ON CONFLICT(day,person) DO UPDATE SET n=n+1", today, pid)
    const model = this.modelFor(kind), began = Date.now(), failed = { error: "The coach could not answer. Try again." }
    const told = (how: string, x?: Said) => {
      const ms = Date.now() - began, cost = this.priceOf(model) ?? [0, 0]
      this.write(x ? "INFO" : "WARN", "ai " + how, { kind, model, member: this.tag(pid), ms, read: x?.read, wrote: x?.wrote }); this.use.add(`ai:${kind}`)
      if (x) { this.use.add("ai:ms", ms); this.use.add(`ai:${kind}:in`, x.read); this.use.add(`ai:${kind}:out`, x.wrote); this.use.add(`ai:${kind}:usd`, Math.round(x.read * cost[0] + x.wrote * cost[1])) }      // millionths of a dollar, at today's price
      else this.use.add("ai:failed")
    }
    try {
      const r = await this.anthropic("/v1/messages", key, { model, max_tokens: 16000, system: SYSTEM, messages: [{ role: "user", content: anonymous(prompt, p) }], stream: true })
      if (!r.ok || !r.body) { await r.body?.cancel(); told("failed " + r.status); return failed }
      const x = await stream(r.body, part ?? (() => {}))
      if (!x) { told("broke off"); return { error: "The coach could not finish. Try again." } }
      told(x.why, x)
      return { truncated: x.why === "max_tokens", text: x.text }
    } catch (e) { told("failed " + (e instanceof Error ? e.name : "")); return failed }
  }
  private coach(p: Person, prompt: string, question: string) {
    if (!p.ai) throw new Refuse(403, "AI coaching is off. You can turn it on in your profile.")
    if (!p.ai_weight && prompt.includes("bodyWeight")) throw new Refuse(403, "The coach may not use your weight. Reload the app.")      // an old open tab after the permission was taken back
    const t = Date.now()
    for (const [k, v] of this.jobs) if (t - v.at > 3600e3) this.jobs.delete(k)      // coach answers are not kept here
    const busy = [...this.jobs.values()].filter((v) => !v.done)
    if (busy.some((v) => v.person === p.id) || busy.length >= 8) throw new Refuse(429, "The coach is still working on the last question.")
    const id = randomBytes(12).toString("hex"), job: Job = { at: t, done: false, person: p.id }
    this.jobs.set(id, job); this.did(p, question ? "do:question" : "do:newplan")
    const work = async () => {
      try {
        const r = await this.claude(p.id, prompt, question ? "coach" : "plan", (text) => { job.text = text })
        delete job.text; Object.assign(job, r)
        if (question && r.text && this.person(p.id)?.health_at) job.chat = await this.member(p.id).chat(question, r.text)      // kept even if the person closed the app meanwhile
      } catch (e) { this.oops(e, "coach"); delete job.text; job.error = "The coach could not answer. Try again." }
      job.done = true
    }
    this.ctx.waitUntil(work())
    return { job: id }
  }
  /** The Sunday job for one member. clock is only given by tests. Returns true when there is nothing left to do this week. */
  protected async insights(pid: string, first: boolean, clock?: string) {
    const p = this.person(pid), w = wall(this.env.TZ), at = clock ?? `${w.date}T${w.time}`, due = this.due(at)
    if (!p?.health_at) return true
    const help: Helper = { ask: (q, kind) => this.claude(pid, q, kind), still: async () => { const x = this.person(pid); return { health: !!x?.health_at, ai: !!x?.ai } } }
    try {
      const done = await this.member(pid).insights(at, due, first, { ai: !!p.ai && this.aiFor(p), patterns: !!p.ai_patterns }, help)
      if (done && !first) this.db.run("UPDATE person SET sunday=? WHERE id=?", due, pid)
      return done
    } catch (e) { this.oops(e, "insights"); return false }
  }
  /** The last Sunday at the hour of the insights, as a local date and time. */
  private due(at: string) { const h = String(Math.min(23, Number(this.env.INSIGHTS_HOUR))).padStart(2, "0") + ":00:00", d = num(at), s = d - ((weekday(d) + 1) % 7), x = `${iso(s)}T${h}`; return x > at ? `${iso(s - 7)}T${h}` : x }

  // ---------------------------------------------------------------- every hour
  async alarm() {
    let more = false
    for (const r of this.db.rows("SELECT id FROM person WHERE watch IS NOT NULL AND watch_bad IS NULL AND paused_at IS NULL AND health_at IS NOT NULL")) if (await this.follow(r.id, 3000)) more = true
    if (now() - (this.setting<number>("tidied") ?? 0) > 3000) {
      this.set("tidied", now())
      try { await this.housekeeping() } catch (e) { this.oops(e, "housekeeping") }
    }
    await this.ctx.storage.setAlarm(Date.now() + (more ? 5e3 : 3600e3))      // a long history is loaded in pieces of about a minute
  }

  // ---------------------------------------------------------------- trackers
  /** The key of a tracker is stored next to the health data, but only the front desk can read it: two databases, and nothing useful in one alone. */
  private box(pid: string) { return createHmac("sha256", this.key).update("tracker " + pid).digest() }
  private seal(pid: string, text: string) { const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", this.box(pid), iv); return Buffer.concat([iv, c.update(text, "utf8"), c.final(), c.getAuthTag()]).toString("base64") }
  private unseal(pid: string, x: string) { const b = Buffer.from(x, "base64"), d = createDecipheriv("aes-256-gcm", this.box(pid), b.subarray(0, 12)); d.setAuthTag(b.subarray(-16)); return Buffer.concat([d.update(b.subarray(12, -16)), d.final()]).toString("utf8") }
  /** One round of syncing for one member. Returns true while there is history left to load. */
  private async follow(pid: string, age: number): Promise<boolean> {
    try {
      const m = this.member(pid), a = await m.access()
      if (!a || !this.person(pid)?.watch) return false
      const r = await m.sync(this.unseal(pid, a.access), age)
      if (r?.key && this.person(pid)?.watch === a.service) await m.rekey(a.service, this.seal(pid, r.key))
      if (!r || !this.person(pid)?.watch) return false
      if (r.why) this.write("WARN", "tracker " + r.why, { service: a.service, member: this.tag(pid) })
      if (r.bad && this.db.run("UPDATE person SET watch_bad=1 WHERE id=? AND watch_bad IS NULL", pid) > 0) { const p = this.person(pid); if (p && !p.paused_at) this.tell(p, trackerMail(this.env.BASE_URL)) }
      if (r.finished) { this.write("INFO", "tracker history loaded", { service: a.service, member: this.tag(pid) }); this.db.run("UPDATE person SET history_at=COALESCE(history_at,?) WHERE id=?", now(), pid); await this.insights(pid, true) }
      return r.more
    } catch (e) { this.oops(e, "tracker"); return false }
  }
  private async soon() { const t = await this.ctx.storage.getAlarm(); if (t === null || t > Date.now() + 5e3) await this.ctx.storage.setAlarm(Date.now() + 5e3) }
  /** What this person can connect today. A login needs PanaFit's own name and password at that company, and the owner's word that it was tried. The owner can try it before. */
  private open(p: Person): string[] { return [...(p.email === this.owner ? ["garmin"] : []), ...(Object.keys(LOGINS) as Brand[]).filter((b) => this.provider(LOGINS[b].group, p.email === this.owner))] }
  private provider(g: Group, owner: boolean) { return GROUPS[g].has(this.env) && (owner || !!this.setting(g)) }
  /** How many people a company sees with us. Some want to look at an app before it has more. */
  private using(g: Group) { return this.db.rows("SELECT watch FROM person WHERE watch IS NOT NULL").filter(({ watch: w }) => isBrand(w) && LOGINS[w].group === g).length }
  private crowded(p: Person, b: Brand) { const g = LOGINS[b].group; return this.using(g) >= GROUPS[g].max && !(isBrand(p.watch) && LOGINS[p.watch].group === g) }
  private backTo() { return this.env.BASE_URL + "/api/tracker/back" }
  /** Gives the access back to the service before we forget it. */
  private async leave(pid: string) {
    try { const a = await this.member(pid).access(); if (a && isBrand(a.service)) this.ctx.waitUntil(LOGINS[a.service].leave(this.env, this.unseal(pid, a.access))) } catch (e) { this.oops(e, "tracker") }
  }
  /** Somebody comes back from the login at their tracker's company. Whatever happened, they land on a page of the app that says it. */
  private async back(a: Ask): Promise<Response> {
    let page = "tracker", id = ""
    const go = (why = "") => new Response(null, { status: 302, headers: { Location: `/#${page}${why && "-no-" + why}`, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } })
    try {
      const p = this.who(a, true); id = p.id; if (!p.done_at) page = "watch"
      this.limit("back:" + p.id, 20, 3600)
      let s: { p?: string; b?: string; v?: string; x?: number } = {}
      try { s = JSON.parse(this.unseal("login", Buffer.from(a.q.get("state") ?? "", "base64url").toString("base64"))) } catch { /* not ours */ }
      if (s.p !== p.id || !isBrand(s.b) || !s.v || !(s.x! > now()) || !this.open(p).includes(s.b)) return go("late")      // only the person who left may come back
      const code = a.q.get("code"); if (!code) return go(a.q.get("error") === "access_denied" ? "denied" : "down")
      if (this.crowded(p, s.b)) return go("full")
      const to = LOGINS[s.b], got = await to.take(this.env, this.backTo(), code.slice(0, 2000), s.v, this.tag(p.id))
      if (!this.person(p.id)?.health_at) { await to.leave(this.env, got.key); return go("late") }
      await this.leave(p.id); await this.member(p.id).attach(s.b, this.seal(p.id, got.key))
      this.db.run("UPDATE person SET watch=?,watch_bad=NULL,watch_at=?,ai_shut=COALESCE(?,ai_shut) WHERE id=?", s.b, now(), to.ai ? null : GROUPS[to.group].name, p.id)
      this.write("INFO", "tracker connected", { service: s.b, member: this.tag(p.id), all: got.all })
      this.ctx.waitUntil(this.follow(p.id, 0)); await this.soon()
      return go(got.all ? "" : "part")
    } catch (e) {
      if (e instanceof Refuse) return go(e.code === 401 ? "login" : "late")
      if (!(e instanceof Trouble)) { this.oops(e, "tracker"); return go("down") }
      this.write("WARN", "tracker not connected: " + e.message, { member: id && this.tag(id) })
      return go(e.message === "scope" ? "scope" : e.message.startsWith("account") ? "account" : "down")
    }
  }
  private async tracker(p: Person, j: O): Promise<string | void> {
    const m = this.member(p.id)
    if (j.off === true) { await this.leave(p.id); await m.detach(); this.db.run("UPDATE person SET watch=NULL,watch_bad=NULL,watch_at=NULL WHERE id=?", p.id); return }
    if (j.sync === true) { this.limit("sync:" + p.id, 20, 3600, "That was often enough for now. New data also arrives by itself."); if (p.watch && !p.watch_bad) this.ctx.waitUntil(this.follow(p.id, 60)); return }
    if (isBrand(j.service)) {                                        // the person logs in at the company, says yes there and comes back to /api/tracker/back
      if (!this.open(p).includes(j.service)) throw new Refuse(403, "This tracker cannot connect yet.")
      this.limit("key:" + p.id, 10, 3600)
      const v = randomBytes(32).toString("base64url")
      if (this.crowded(p, j.service)) throw new Refuse(409, "All places for this tracker are taken at the moment.")
      return LOGINS[j.service].ask(this.env, this.backTo(), Buffer.from(this.seal("login", JSON.stringify({ p: p.id, b: j.service, v, x: now() + 900 })), "base64").toString("base64url"), createHash("sha256").update(v).digest("base64url"))
    }
    if (j.service !== "garmin") throw new Refuse(400, "Bad request")
    if (p.email !== this.owner) throw new Refuse(403, "Garmin cannot connect for members yet.")      // Garmin gives this kind of key for one's own data and one's own use
    this.limit("key:" + p.id, 10, 3600)
    const key = String(j.key ?? "").trim().replace(/^ApiKey\s+/i, "")
    if (!/^[\x21-\x7e]{8,4000}$/.test(key)) throw new Refuse(400, "That does not look like a key. Copy it again from Garmin.")
    try { await garmin(this.env.GARMIN_BASE).token(key) } catch (e) { throw e instanceof Trouble && e.kind === "key" ? new Refuse(400, "Garmin does not accept this key. Copy it again, or create a new one.") : new Refuse(503, "Garmin could not be reached. Try again in a few minutes.") }
    await this.leave(p.id); await m.attach("garmin", this.seal(p.id, key))
    this.db.run("UPDATE person SET watch='garmin',watch_bad=NULL,watch_at=? WHERE id=?", now(), p.id)
    this.write("INFO", "tracker connected", { service: "garmin", member: this.tag(p.id) })
    this.ctx.waitUntil(this.follow(p.id, 0)); await this.soon()      // the alarm goes on if this object is moved meanwhile
  }
  protected async housekeeping() {
    const t = now(), db = this.db, today = this.today()
    db.run("DELETE FROM session WHERE expires<?", t); db.run("DELETE FROM reset WHERE expires<?", t); db.run("DELETE FROM admin_open WHERE until<?", t); db.run("DELETE FROM ask WHERE at<?", t - 7 * DAY); db.run("DELETE FROM hit WHERE at<?", t - DAY); db.run("DELETE FROM invite_code WHERE maker IS NOT NULL AND used=0 AND expires<?", t)
    db.run("DELETE FROM ai WHERE day<?", iso(num(today) - 90)); db.run("DELETE FROM log WHERE at<?", t - 365 * DAY); db.run("DELETE FROM letter WHERE at<?", t - 365 * DAY); db.run("DELETE FROM journal WHERE at<?", t - KEEP_LOG * DAY); db.run("DELETE FROM journal WHERE id<(SELECT MAX(id)-50000 FROM journal)")
    this.use.flush(); this.use.tidy()
    for (const r of db.rows("SELECT id,created FROM person WHERE profile_at IS NULL AND created<? AND email<>?", t - 7 * DAY, this.owner)) if (await this.remove(r.id)) this.use.left(r.created)      // never finished signing up
    db.run("DELETE FROM wait WHERE at<?", t - 365 * DAY); await this.offer()
    if (this.mailing()) for (const p of db.rows<Person>("SELECT * FROM person WHERE done_at IS NULL AND hello_at IS NULL AND nudge_at IS NULL AND email_at IS NOT NULL AND paused_at IS NULL AND created<? AND created>? AND seen<? AND email<>?", t - DAY, t - 6 * DAY, t - 3 * 3600, this.owner))
      if (!(await this.mail(p.email, { hello: greeting(p.name), ...nudgeMail(this.env.BASE_URL, !p.profile_at) }))) db.run("UPDATE person SET nudge_at=? WHERE id=?", t, p.id)
    if (this.mailing()) for (const r of db.rows("SELECT id,email,email_at,idle_at FROM person WHERE seen<? AND email<>?", t - (IDLE - WARN) * DAY, this.owner)) {      // only while emails are on, so nobody loses an account without a warning
      if (!r.email_at) continue
      if (!r.idle_at) { if (!(await this.mail(r.email, idleMail(this.env.BASE_URL, WARN)))) { db.run("UPDATE person SET idle_at=? WHERE id=?", t, r.id); this.write("INFO", "told about an unused account", { member: this.tag(r.id) }) } }
      else if (r.idle_at < t - WARN * DAY) { this.note("Deleted an account that nobody used for two years"); await this.remove(r.id) }
    }
    const w = wall(this.env.TZ), due = this.due(`${w.date}T${w.time}`)
    for (const r of db.rows("SELECT id FROM person WHERE health_at IS NOT NULL AND (sunday IS NULL OR sunday<?)", due)) await this.insights(r.id, false)
    if (this.setting("sized") !== today) {                          // once a day: how much is stored
      let size = this.ctx.storage.sql.databaseSize
      for (const r of db.rows("SELECT id FROM person WHERE health_at IS NOT NULL")) size += await this.member(r.id).size()
      this.use.keep("size", size); this.set("sized", today); this.set("size", size)
    }
  }

  // ---------------------------------------------------------------- going back in time
  /** Puts all accounts and health data back. Cloudflare keeps every change of the last 30 days. People who deleted something in the meantime stay without it. */
  private async restore(to: { at: number } | { undo: Marks }) {
    const people = this.db.rows("SELECT id FROM person").map((r) => r.id as string), keeper = this.keeper(), at = "at" in to ? to.at : now(), marks: Marks = { at: now(), hub: "", people: {} }
    marks.hub = await this.rewind("at" in to ? to : { mark: to.undo.hub })      // the front desk first: if this is not possible, nothing has changed yet
    await keeper.put("restore", { at, asked: now(), people } satisfies Restore)
    const ids = "at" in to ? this.db.rows("SELECT id FROM person WHERE health_at IS NOT NULL").map((r) => r.id as string) : Object.keys(to.undo.people)
    for (const id of ids) try {
      const m = this.member(id)
      marks.people[id] = await m.rewind("at" in to ? to : { mark: to.undo.people[id]! })
      await m.stop()
    } catch (e) { this.oops(e, "restore") }
    await keeper.put("marks", marks)
    setTimeout(() => this.ctx.abort("restoring"), 300)
  }
  protected async rewind(to: { at: number } | { mark: string }) {
    const mark = "mark" in to ? to.mark : await this.ctx.storage.getBookmarkForTime(to.at * 1000)
    return this.ctx.storage.onNextSessionRestoreBookmark(mark)
  }
  /** The first start after a restore: what somebody deleted since then is deleted again, and everybody has to log in. */
  private async afterRestore() {
    const keeper = this.keeper(), r: Restore | null = JSON.parse(await keeper.get("restore"))
    if (!r) return
    for (const g of await keeper.since(r.at)) {
      if (g.what === "all") { for (const t of ["session", "ai", "active", "ask"]) this.db.run(`DELETE FROM ${t} WHERE person=?`, g.id); this.db.run("DELETE FROM person WHERE id=?", g.id); this.orphans(g.id) }
      else this.db.run("UPDATE person SET health_at=NULL,ai=0,ai_weight=0,ai_patterns=0,goal_at=NULL,plan_at=NULL,watch_at=NULL,watch=NULL,watch_bad=NULL,history_at=NULL,done_at=NULL WHERE id=?", g.id)
      await this.member(g.id).wipe()
    }
    for (const id of r.people) if (!this.person(id)) await this.member(id).wipe()      // joined after that moment, so the account no longer exists
    this.db.run("DELETE FROM session"); this.db.run("DELETE FROM admin_open")
    this.note(`Restored all data to ${wall(this.env.TZ, r.at * 1000).date} ${wall(this.env.TZ, r.at * 1000).time.slice(0, 5)}`); this.write("INFO", "restored", { at: new Date(r.at * 1000).toISOString() })
    await keeper.put("restore", null)
  }

  // ---------------------------------------------------------------- the owner's administration page
  /** Accounts, codes and the state of the app. Nothing here opens a health database. */
  private async view() {
    const t = now(), db = this.db, d = num(this.today()), by = (q: string, k: string, ...a: unknown[]) => new Map(db.rows(q, ...a).map((r) => [r[k], r]))
    const here = by("SELECT person,COUNT(*) n FROM active WHERE day>? GROUP BY person", "person", iso(d - 30)), month = by("SELECT person,SUM(n) n FROM ai WHERE day>=? GROUP BY person", "person", iso(d - 30)), per = by("SELECT day,SUM(n) n FROM ai WHERE day>? GROUP BY day", "day", iso(d - 14)), asked = by("SELECT person,at FROM ask", "person")
    const every = db.rows("SELECT * FROM invite_code ORDER BY created DESC, rowid DESC"), codes = every.filter((c) => c.maker === null), guests = every.filter((c) => c.maker !== null && (c.used || c.expires > t)), people = db.rows<Person>("SELECT * FROM person ORDER BY created"), names = new Map(people.map((p) => [p.id, p.username ? "@" + p.username : p.email])), by1 = (m: string) => names.get(m) ?? "a former member", alias = new Map(every.map((c) => [c.code, c.maker === null ? c.label ?? "" : "Invited by " + by1(c.maker)])), key = this.aiKey(), models = { coach: this.modelFor("coach"), rest: this.modelFor("rest") }
    const marks: Marks | null = JSON.parse(await this.keeper().get("marks"))
    return {
      now: t, url: this.env.BASE_URL, places: [people.length, this.places],
      members: people.map((p) => { const mine = p.email === this.owner; return { id: p.id, email: p.email, name: p.name, username: p.username, joined: p.created, seen: p.seen, step: this.step(p), tag: this.tag(p.id), paused: !!p.paused_at, owner: mine, two: !!p.two, ai: month.get(p.id)?.n ?? 0, here: here.get(p.id)?.n ?? 0, asked: asked.get(p.id)?.at ?? null, code: mine ? "" : p.invite ?? "", alias: mine ? "" : alias.get(p.invite) ?? "", policy: p.policy === POLICY, email_ok: !!p.email_at, news: !!p.news_at } }),
      letters: db.rows("SELECT at,kind,subject,sent,failed FROM letter ORDER BY id DESC LIMIT 30"), readers: { note: this.readers("note").length, news: this.readers("news").length },
      codes: codes.map((c) => ({ code: c.code, alias: c.label ?? "", used: c.used, on: c.expires > t, made: c.created })),
      door: this.door().door, waiting: db.rows("SELECT email,at,until FROM wait ORDER BY until IS NULL,at,email"),
      guests: guests.map((c) => { const p = people.find((x) => x.invite === c.code); return { by: by1(c.maker), made: c.created, until: c.expires, used: !!c.used, who: p ? names.get(p.id)! : "" } }),
      settings: { join_off: !!this.setting("join_off"), ai_off: !!this.setting("ai_off"), ai_told: !!this.setting("ai_told"), logins: (Object.keys(GROUPS) as Group[]).map((id) => ({ id, name: GROUPS[id].name, keys: GROUPS[id].has(this.env), on: !!this.setting(id), n: this.using(id), max: GROUPS[id].max === Infinity ? 0 : GROUPS[id].max })), notice: this.setting("notice") || "", debug: (this.setting("debug") || 0) > t, mail: this.mailing(), guests: this.guests() },
      mail: { from: this.env.MAIL_FROM, bad: this.setting<{ at: number; why: string }>("mail_bad") },
      ai: { key: !!key, from: this.secret("ai_key") ? "page" : key ? "secret" : "", last: key.slice(-4), models, prices: Object.fromEntries(Object.values(models).map((m) => [m, this.priceOf(m)])), each: Number(this.env.AI_PER_PERSON_PER_DAY), all: Number(this.env.AI_TOTAL_PER_DAY), days: Array.from({ length: 14 }, (_, i) => per.get(iso(d - 13 + i))?.n ?? 0) },
      system: { version: VERSION, admin: ADMIN, started: db.one("SELECT at FROM release ORDER BY id DESC LIMIT 1").at as number, steps: [STEPS.length, MEMBER_STEP], data: this.setting("size") ?? this.ctx.storage.sql.databaseSize, place: this.env.JURISDICTION, errors: db.rows("SELECT at,line what FROM journal WHERE level='ERROR' AND at>? ORDER BY id DESC LIMIT 30", t - 7 * DAY).map((e) => ({ at: e.at, what: e.what.split(" | ")[0].slice(0, 160) })) },
      restore: { from: Math.max(t - BACK * DAY + 3600, db.one("SELECT MIN(at) at FROM release").at), undo: marks && marks.at > t - BACK * DAY ? marks.at : null },
      releases: db.rows("SELECT at,version,was,admin FROM release ORDER BY id DESC LIMIT 50"), versions: VERSIONS, admins: ADMINS,
      log: db.rows("SELECT * FROM log ORDER BY id DESC LIMIT 100").map((r) => ({ at: r.at, what: r.what, who: r.person ? names.get(r.person) ?? "a former member" : "" })),
    }
  }
  private aliasOk(text: unknown, code = "") {
    const a = words(text).slice(0, 40)
    if (a && this.db.one("SELECT 1 FROM invite_code WHERE code<>? AND lower(label)=lower(?)", code, a)) throw new Refuse(400, "Another code already has that alias.")
    return a
  }
  /** One change by the owner. Returns what the page should show besides the new state. */
  private async change(j: O, boss: Person, token: string): Promise<O> {
    const db = this.db, on = j.value === true, own = () => { if (!right(j.password, boss.password)) throw new Refuse(400, "That password is not right.") }
    switch (j.do) {
      case "code":
        { const a = this.aliasOk(j.alias); this.limit("codes", 60, DAY, "That is 60 codes today. Continue tomorrow.")
        db.run("INSERT INTO invite_code(code,label,created,expires) VALUES(?,?,?,?)", newCode(), a, now(), ALWAYS); this.note("Made an invite code"); return {} }
      case "code_on": case "alias": {
        const code = cleanCode(j.code)
        if (!(j.do === "alias" ? db.run("UPDATE invite_code SET label=? WHERE code=? AND maker IS NULL", this.aliasOk(j.alias, code), code) : db.run("UPDATE invite_code SET expires=? WHERE code=? AND maker IS NULL", on ? ALWAYS : now(), code))) throw new Refuse(400, "That code does not exist.")
        this.note(j.do === "alias" ? "Renamed an invite code" : on ? "Enabled an invite code" : "Disabled an invite code"); return {}
      }
      case "key": {
        this.limit("key", 10, 3600, "Too many tries. Wait an hour."); own()
        const key = String(j.key ?? "").trim()
        if (key && !/^sk-ant-[\w-]{20,300}$/.test(key)) throw new Refuse(400, "That does not look like an Anthropic key. It starts with sk-ant-.")
        if (key) await this.askAnthropic("/v1/models?limit=1", key)      // only a key that works replaces the old one
        this.keep("ai_key", key); this.note(key ? "Connected an Anthropic key" : "Removed the Anthropic key"); return {}
      }
      case "model": {
        const model = String(j.model ?? ""), cost = j.price
        if (!["coach", "rest"].includes(j.for) || !/^claude-[a-z0-9.-]{3,60}$/.test(model)) throw new Refuse(400, "Bad request")
        if (cost != null) { if (!Array.isArray(cost) || cost.length !== 2 || !cost.every((x) => isNum(x) && x >= 0 && x <= 1000)) throw new Refuse(400, "Enter two prices in dollars.") }
        else if (!this.priceOf(model)) throw new Refuse(400, "The price of this model is not known here yet. Enter it, so the statistics can show the cost.")
        if (model !== this.modelFor(j.for)) { this.limit("model", 20, 3600); await this.askAnthropic("/v1/messages", this.aiKey() || "none", { model, max_tokens: 300, messages: [{ role: "user", content: "Reply with OK." }] }, 90) }      // does it really answer with this key?
        this.set("models", { ...(this.setting<O>("models") ?? {}), [j.for]: model })
        if (cost != null) this.set("prices", { ...(this.setting<O>("prices") ?? {}), [model]: cost })
        this.note(`Set the model for ${j.for === "coach" ? "the coach" : "plans and insights"}: ${model}`); return {}
      }
      case "guests": { const n = j.value; if (!Number.isInteger(n) || n < 0 || n > 10) throw new Refuse(400, "Choose a number from 0 to 10."); this.set("guests", n); this.note(n ? `Set the invites for each member to ${n}` : "Members can no longer invite"); return {} }
      case "join_off": this.set("join_off", on); this.note(on ? "Closed new accounts" : "Opened new accounts"); this.ctx.waitUntil(this.offer()); return {}
      case "login": {
        const id = String(j.id) as Group; if (!Object.hasOwn(GROUPS, id)) throw new Refuse(400, "Bad request")
        if (on && !GROUPS[id].has(this.env)) throw new Refuse(400, `Enter ${id.toUpperCase()}_ID and ${id.toUpperCase()}_SECRET in Cloudflare first.`)
        this.set(id, on); this.note(on ? `Opened ${GROUPS[id].name} for members` : `Closed ${GROUPS[id].name}. Those already connected go on`); return {}
      }
      case "ai_told": this.set("ai_told", on ? now() : 0); this.note(on ? "Said that the data protection commissioner was told about AI" : "Closed AI for other members"); return {}
      case "ai_off": this.set("ai_off", on); this.note(on ? "Switched AI off for everybody" : "Switched AI on again"); return {}
      case "mail": {
        if (on) { this.limit("key", 10, 3600, "Too many tries. Wait an hour."); const bad = await this.mail(boss.email, pinMail("123456")); if (bad) throw new Refuse(400, bad) }      // only if the owner gets one
        this.set("mail", on); this.note(on ? "Switched on emails to members" : "Switched off emails to members"); return {}
      }
      case "letter": return this.letter(j, boss)
      case "wait_drop": if (!db.run("DELETE FROM wait WHERE email=?", String(j.email))) throw new Refuse(400, "That address is not on the list any more."); this.note("Took somebody off the waiting list"); this.ctx.waitUntil(this.offer()); return {}
      case "system": return this.system(j.id, boss)
      case "notice": { const v = words(j.value).slice(0, 200); this.set("notice", v); this.note(v ? "Changed the message to members" : "Removed the message to members"); return {} }
      case "debug": this.set("debug", on ? now() + 3600 : 0); this.write("INFO", "detailed log " + (on ? "on for an hour" : "off")); return {}
      case "restore": case "undo": {
        this.limit("restore", 8, 3600); own()
        const undo: Marks | null = j.do === "undo" ? JSON.parse(await this.keeper().get("marks")) : null
        if (j.do === "undo" ? !undo || undo.at < now() - BACK * DAY : !Number.isInteger(j.at) || j.at < now() - BACK * DAY || j.at > now() - 60) throw new Refuse(400, "Choose a moment in the last 30 days.")
        this.note(j.do === "undo" ? "Asked to undo the restore" : "Asked to restore all data")
        this.use.flush()
        try { await this.restore(undo ? { undo } : { at: j.at }) } catch (e) { this.oops(e, "restore"); throw new Refuse(400, "Cloudflare could not find the data of that moment. Nothing was changed. Choose a later moment.") }
        return { restarting: true }
      }
      case "resetcode": case "signout": case "two_off": case "pause": case "resume": case "delete": {
        const p = this.person(String(j.id))
        if (!p) throw new Refuse(400, "That account does not exist any more.")
        if (j.do === "resetcode") { const code = this.resetCode(p.email); db.run("DELETE FROM ask WHERE person=?", p.id); this.note("Made a password reset for", p.id); return { reset: code } }
        if (j.do === "two_off") { this.twoOff(p.id); if (p.two) this.tell(p, twoMail(this.env.BASE_URL, false)); this.note("Switched off the second login step of", p.id); return {} }
        if (j.do === "signout") { db.run("DELETE FROM session WHERE person=? AND hash<>?", p.id, token); this.note("Signed out all devices of", p.id); return {} }
        if (p.email === this.owner) throw new Refuse(400, "This is your own account. You can delete it in the app.")
        if (j.do === "delete") { if (!this.confirmed(j, p)) throw new Refuse(400, "That does not match."); await this.remove(p.id); this.tell(p, goneMail()); this.note("Deleted a member and their data"); return {} }
        db.run("UPDATE person SET paused_at=? WHERE id=?", j.do === "pause" ? now() : null, p.id)
        if (j.do === "pause") db.run("DELETE FROM session WHERE person=?", p.id)
        this.note(j.do === "pause" ? "Paused" : "Opened again", p.id); return {}
      }
    }
    throw new Refuse(400, "Bad request")
  }
  private confirmed(j: O, p: Person) { return String(j.confirm ?? "").trim().replace(/^@+/, "").toLowerCase() === (p.username || p.email).toLowerCase() }
  private stats(q: URLSearchParams) { return this.use.look(this.owner, ["7", "30", "90"].includes(q.get("days") ?? "") ? Number(q.get("days")) : 30, Object.fromEntries(AI.map((k) => [k, this.modelFor(k)]))) }
  private lines(q: string, ...a: unknown[]) { return this.db.rows(q, ...a).map((r) => { const w = wall(this.env.TZ, r.at * 1000); return { day: w.date, text: `${w.date} ${w.time} ${r.level.padEnd(5)} ${r.line}` } }) }
  /** Everything that helps to find a fault, in one ZIP that is safe to pass on: no names, addresses, keys or health data. */
  private async debugFile() {
    const v = await this.view(), { errors, ...system } = v.system, { last: _, ...ai } = v.ai, { notice: _n, ...switches } = v.settings, logs = new Map<string, string[]>()
    for (const l of this.lines("SELECT at,level,line FROM journal ORDER BY id")) logs.set(l.day, [...(logs.get(l.day) ?? []), l.text])
    const about = { version: VERSION, admin: ADMIN, made: new Date().toISOString(), system, errors, ai, switches, settings: { BASE_URL: this.env.BASE_URL, TZ: this.env.TZ, MAX_PEOPLE: this.places, INSIGHTS_HOUR: this.env.INSIGHTS_HOUR }, releases: v.releases,
      members: v.members.map((m) => ({ member: m.tag, step: m.step, paused: m.paused, owner: m.owner, "days since here": m.seen ? Math.floor((v.now - m.seen) / DAY) : null })) }
    return zip([["about.json", JSON.stringify(about, null, 1)], ...[...logs].map(([d, l]) => [`logs/panafit-${d}.log`, l.join("\n") + "\n"] as [string, string])])
  }

  // ---------------------------------------------------------------- requests
  private token(req: Request) { const m = new RegExp(`(?:^|;\\s*)${this.cookie}=([\\w-]{20,80})(?:;|$)`).exec(req.headers.get("Cookie") ?? ""); return m ? this.digest(m[1]!) : "" }
  private who(a: Ask, health = false) {
    const p = this.db.one<Person>("SELECT p.* FROM session s JOIN person p ON p.id=s.person WHERE s.hash=? AND s.expires>? AND p.paused_at IS NULL", this.token(a.req), now())
    if (!p) throw new Refuse(401, "Sign in again.")
    a.who = this.tag(p.id)
    if (health && !p.health_at) throw new Refuse(403, "Finish setting up your account first.")
    if ((p.seen ?? 0) < now() - 3600 || wall(this.env.TZ, (p.seen ?? 0) * 1000).date !== this.today()) { this.db.run("UPDATE person SET seen=?,idle_at=NULL WHERE id=?", now(), p.id); this.use.visit(p.id, p.email === this.owner) }
    return p
  }
  private boss(a: Ask) { const p = this.who(a); if (!this.owner || p.email !== this.owner) throw new Refuse(404, "Not found"); return p }
  /** The owner, signed in, who also typed the password on this device during the last hour. */
  private admin(a: Ask) {
    const p = this.boss(a)
    if (!this.db.run("UPDATE admin_open SET until=? WHERE hash=? AND until>?", now() + OPEN, this.token(a.req), now())) throw new Refuse(423, "Enter your password to open this page.")
    return p
  }
  async fetch(req: Request): Promise<Response> {
    const began = Date.now(), u = new URL(req.url), a: Ask = { req, path: u.pathname, ip: req.headers.get("CF-Connecting-IP") ?? "", q: u.searchParams, j: {} }, where = `${req.method} ${u.pathname.replace(/\/[0-9a-f]{24}$/, "/...").slice(0, 80)}`
    let r: Response
    try { r = await (req.method === "GET" || req.method === "HEAD" ? this.get(a) : req.method === "POST" ? this.post(a) : Promise.reject(new Refuse(405, "Not allowed"))) }
    catch (e) { if (e instanceof Refuse) r = send(e.code, { error: e.message }); else { this.oops(e, where); r = send(500, { error: "Something went wrong on our side. Try again." }) } }
    const ms = Date.now() - began, bad = r.status >= 500, slow = ms > 3000
    this.use.add("req"); this.use.add("req:ms", ms); if (bad) this.use.add("req:bad"); if (slow) this.use.add("req:slow")
    if (bad || slow || (this.setting("debug") || 0) > now()) this.write(bad || slow ? "WARN" : "DEBUG", where, { status: r.status, ms, member: a.who })
    return r
  }
  private async get(a: Ask): Promise<Response> {
    const stamp = () => { const w = wall(this.env.TZ); return w.date.replace(/-/g, "") + "-" + w.time.slice(0, 5).replace(":", "") }, file = (name: string) => ({ "Content-Disposition": `attachment; filename="${name}"` })
    switch (a.path) {
      case "/api/door": return send(200, this.door())
      case "/api/me": try { return send(200, { me: this.me(this.who(a)) }) } catch (e) { if (e instanceof Refuse) return send(200, { me: null }); throw e }
      case "/api/username": { const p = this.who(a), n = (a.q.get("u") ?? "").replace(/^@+/, ""); this.limit("name:" + p.id, 80, 600); const why = this.nameProblem(n, p.id); return send(200, { ok: !why, why }) }
      case "/api/data": { const p = this.who(a, true), q = a.q.get("today") ?? "", t = num(this.today()); return send(200, await this.member(p.id).data(/^\d{4}-\d\d-\d\d$/.test(q) && Math.abs(num(q) - t) <= 1 ? q : iso(t), !!p.ai && this.aiFor(p))) }
      case "/api/news-off": return new Response(null, { status: 302, headers: { Location: `/#news-off-${(a.q.get("t") ?? "").replace(/[^0-9a-f]/g, "").slice(0, 40)}`, "Cache-Control": "no-store" } })      // somebody opened the address for mail apps: ask first
      case "/api/invites": return send(200, this.invites(this.who(a)))
      case "/api/tracker": return send(200, { link: await this.member(this.who(a, true).id).link() })
      case "/api/tracker/back": return this.back(a)
      case "/api/fresh": { const p = this.who(a, true); if (p.watch && !p.watch_bad) this.ctx.waitUntil(this.follow(p.id, 900)) }      // somebody opened the app: look for this morning's data
        return send(200, { ...(await this.member(this.who(a, true).id).fresh()), notice: this.setting("notice") || "", version: VERSION })      // a tiny question the open app asks every 5 minutes
      case "/api/export": {
        const p = this.who(a), health = p.health_at ? JSON.parse(await this.member(p.id).export()) : { days: [], workouts: [], weights: [], drinks: [], insights: [], coachChat: [], settings: {} }
        return send(200, JSON.stringify({ app: APP, exported: new Date().toISOString(), account: { email: p.email, name: p.name, dob: p.dob, username: p.username, created: p.created, emailConfirmed: p.email_at, twoStepLogin: !!p.two, newsByEmail: p.news_at, consentHealth: p.health_at, consentAi: !!p.ai, consentAiChanged: p.ai_at, consentAiWeight: !!p.ai_weight, consentAiWeightChanged: p.ai_weight_at, consentAiPatterns: !!p.ai_patterns, consentAiPatternsChanged: p.ai_patterns_at, privacyPolicy: p.policy, privacyPolicyConfirmed: p.policy_at, inviteCode: p.invite, invitesMade: this.db.rows("SELECT created,expires,used FROM invite_code WHERE maker=? ORDER BY created", p.id).map((c) => ({ made: c.created, until: c.expires, used: !!c.used })), daysUsed: this.db.rows("SELECT day FROM active WHERE person=? ORDER BY day", p.id).map((r) => r.day) }, ...health }, null, 1), file("panafit-data.json"))
      }
      case "/api/admin": this.admin(a); return send(200, await this.view())
      case "/api/admin/models": this.admin(a); return send(200, { models: await this.models() })
      case "/api/admin/stats": this.admin(a); return send(200, this.stats(a.q))
      case "/api/admin/stats.csv": this.admin(a); return send(200, table(this.stats(a.q)), { "Content-Type": "text/csv; charset=utf-8", ...file(`panafit-statistics-${stamp().slice(0, 8)}.csv`) })
      case "/api/admin/log": this.admin(a); return send(200, { lines: this.lines("SELECT * FROM (SELECT id,at,level,line FROM journal ORDER BY id DESC LIMIT 300) ORDER BY id").map((l) => l.text) })
      case "/api/admin/debug.zip": this.admin(a); this.note("Downloaded the debug file"); return send(200, await this.debugFile(), { "Content-Type": "application/zip", ...file(`panafit-debug-${stamp()}.zip`) })
    }
    const id = /^\/api\/job\/([0-9a-f]{24})$/.exec(a.path)?.[1]
    if (id) {
      const p = this.who(a, true), x = this.jobs.get(id)
      if (!x || x.person !== p.id) throw new Refuse(404, "The server restarted. Try again.")
      const { person: _, at: _a, ...show } = x
      return send(200, show)
    }
    throw new Refuse(404, "Not found")
  }
  private async post(a: Ask): Promise<Response> {
    const { req, path } = a, big = path === "/api/import", size = Number(req.headers.get("Content-Length") ?? 0), most = big ? 3e6 : 25e4, no = new Refuse(400, "Bad request")
    if (path === "/api/news-off") { this.limit("stop:" + a.ip, 60, 3600); await req.body?.cancel(); this.newsOff(a.q.get("t")); return send(200, OK) }      // mail apps call this without our page, and the code in the address is the permission. It can only stop emails
    let from = ""; try { from = new URL(req.headers.get("Origin") ?? "").host } catch { /* no origin */ }
    if (from !== this.host || !(req.headers.get("Content-Type") ?? "").startsWith("application/json") || size > most) throw no
    if (big) this.who(a, true)                                        // before reading a large body
    const text = await req.text()
    if (text.length > most) throw no
    try { a.j = JSON.parse(text) } catch { throw no }
    const j = a.j
    if (!j || typeof j !== "object" || Array.isArray(j)) throw no
    switch (path) {
      case "/api/oops": {                                             // a fault in the app on somebody's phone
        this.limit("oops:" + a.ip, 20, 3600)
        let p: { name: string | null; username: string | null; email: string } = { name: "", username: "", email: "nobody@example.com" }
        try { p = this.who(a) } catch { /* not signed in */ }
        const word = (k: string, n: number) => anonymous(String(j[k] ?? "").slice(0, 2000).replace(/["'`“”][^"'`“”]{0,200}["'`“”]/g, "'...'"), p).slice(0, n)
        this.use.add("phone")
        this.write("ERROR", `phone: ${word("what", 200).replace(/\d+(?:[.,]\d+)?/g, "#")} | ${word("where", 400)}`, { screen: String(j.screen ?? "").replace(/[^a-z-]/g, "").slice(0, 30), version: String(j.version ?? "").replace(/[^0-9.]/g, "").slice(0, 12), member: a.who })
        return send(200, OK)
      }
      case "/api/auth/check": {
        const { email, mine, known, ask } = this.mayJoin(a), k = this.digest("seen " + email)
        if (ask) return send(200, { code: true })
        if (!mine && !known && !this.db.one("SELECT 1 FROM hit WHERE k=?", k)) { this.db.run("INSERT INTO hit(k,at) VALUES(?,?)", k, now()); this.use.add("on:right") }      // typing the same address again is no second person
        if (mine || !this.mailing()) return send(200, OK)
        await this.sendPin(a, email, known ? knownMail(this.env.BASE_URL) : undefined); return send(200, { pin: true })
      }
      case "/api/auth/wait": return send(200, await this.wait(a))
      case "/api/wait-off": this.limit("stop:" + a.ip, 60, 3600); this.leaveList(j.t); return send(200, OK)
      case "/api/auth/pin": this.limit("reset:" + a.ip, 40, 3600); this.checkPin(this.mayJoin(a).email, j.pin); return send(200, OK)
      case "/api/auth/ask": this.forgot(a); return send(200, { mail: this.mailing() })
      case "/api/auth/join": return this.join(a)
      case "/api/auth/login": return this.login(a)
      case "/api/auth/reset": return this.reset(a)
    }
    let p = this.who(a)
    switch (path) {
      case "/api/auth/out": if (j.all === true) this.db.run("DELETE FROM session WHERE person=?", p.id); else this.db.run("DELETE FROM session WHERE hash=?", this.token(req)); return send(200, OK, this.gone())
      case "/api/delete": if (!this.confirmed(j, p)) throw new Refuse(400, "That does not match your username."); await this.remove(p.id); this.tell(p, goneMail()); this.did(p, "on:deleted"); return send(200, OK, this.gone())
      case "/api/password":
        this.limit("password:" + p.id, 8, 900)
        if (!right(j.old, p.password)) throw new Refuse(400, "Your current password is not right.")
        this.db.run("UPDATE person SET password=? WHERE id=?", scramble(goodPassword(j.new, p.email)), p.id); this.db.run("DELETE FROM session WHERE person=? AND hash<>?", p.id, this.token(req)); this.tell(p, passwordMail(this.env.BASE_URL))
        return send(200, OK)
      case "/api/two": { const r = this.two(p, j, this.token(req)); return send(200, { ...r, me: this.me(this.person(p.id)!) }) }
      case "/api/news": if (typeof j.on !== "boolean") break; this.db.run("UPDATE person SET news_at=? WHERE id=?", j.on ? p.news_at ?? now() : null, p.id); return send(200, { me: this.me(this.person(p.id)!) })
      case "/api/invites": this.invite(p, j); return send(200, { ...this.invites(p), me: this.me(p) })
      case "/api/email":                                              // members from before emails were on, and the owner
        if (!this.mailing() || p.email_at) break
        if (j.pin === undefined) { await this.sendPin(a, p.email); return send(200, OK) }
        this.limit("password:" + p.id, 8, 900); this.checkPin(p.email, j.pin)
        this.db.run("DELETE FROM pin WHERE email=?", p.email); this.db.run("UPDATE person SET email_at=? WHERE id=?", now(), p.id); return send(200, { me: this.me(this.person(p.id)!) })
      case "/api/policy": if (j.confirm !== true) break; this.db.run("UPDATE person SET policy=?,policy_at=? WHERE id=?", POLICY, now(), p.id); return send(200, { me: this.me(this.person(p.id)!) })
      case "/api/profile": this.profile(p, j); return send(200, { me: this.me(this.person(p.id)!) })
      case "/api/consent": await this.consent(p, j); return send(200, { me: this.me(this.person(p.id)!) })
      case "/api/onboard": p = this.who(a, true); await this.onboard(p, j); return send(200, { me: this.me(this.person(p.id)!) })
      case "/api/admin/open":
        this.boss(a); this.limit("admin", 8, 900)
        if (!right(j.password, p.password)) { this.note("Wrong password on the administration page"); throw new Refuse(400, "That password is not right.") }
        this.db.run("INSERT INTO admin_open(hash,until) VALUES(?,?) ON CONFLICT(hash) DO UPDATE SET until=excluded.until", this.token(req), now() + OPEN)
        return send(200, await this.view())
      case "/api/admin/lock": this.db.run("DELETE FROM admin_open WHERE hash=?", this.token(req)); return send(200, OK)
      case "/api/admin": { const more = await this.change(j, this.admin(a), this.token(req)); return send(200, { ...(await this.view()), ...more }) }
    }
    p = this.who(a, true)
    const m = this.member(p.id), fine = (why: string) => { if (why) throw new Refuse(400, why) }
    switch (path) {
      case "/api/state":
        fine(await m.state(j))
        if ("planAnswer" in j) this.did(p, "plan" in j ? "change:yes" : "change:no"); else if (j.plan) this.did(p, "do:plan")
        if ("goals" in j || "goalOrder" in j) this.did(p, "do:goals")
        if ("todayOrder" in j || "todayHide" in j) this.did(p, "do:layout")
        return send(200, OK)
      case "/api/used":                                               // which screens were opened: only added to the totals
        if (!j.screens || typeof j.screens !== "object" || Array.isArray(j.screens)) break
        this.limit("used:" + p.id, 120, 3600)
        for (const k of SCREENS) if (Object.hasOwn(j.screens, k) && Number.isInteger(j.screens[k]) && j.screens[k] > 0 && j.screens[k] <= 100) this.did(p, "open:" + k, j.screens[k])
        return send(200, OK)
      case "/api/insight": {
        if (!Number.isInteger(j.id) || !["yes", "no", null, undefined].includes(j.fb)) break
        if ((await m.feedback(j.id, j.fb ?? null)) && j.fb) this.did(p, "insight:" + j.fb)
        return send(200, OK)
      }
      case "/api/weight": fine(await m.weight(j.date, j.kg)); this.did(p, "do:weight"); return send(200, OK)
      case "/api/sleep": fine(await m.sleep(j.date, j.hours)); this.did(p, "do:sleep"); return send(200, OK)
      case "/api/drink": { this.limit("drink:" + p.id, 200, 3600); const r = await m.drink(j); fine(r.error ?? ""); if (!("remove" in j)) this.did(p, "do:habit"); return send(200, r) }
      case "/api/import": {
        this.limit("import:" + p.id, 60, 3600)
        const l = [j.days ?? [], j.acts ?? [], j.weights ?? []]
        if (!l.every((x) => Array.isArray(x) && x.length <= 2000)) throw no
        const saved = await m.import(l[0], l[1], l[2])
        if (j.last === true) { this.db.run("UPDATE person SET history_at=COALESCE(history_at,?) WHERE id=?", now(), p.id); this.ctx.waitUntil(this.insights(p.id, true)) }
        return send(200, { ok: true, saved })
      }
      case "/api/coach": if (typeof j.prompt !== "string") break; return send(202, this.coach(p, j.prompt.slice(0, 120_000), String(j.question ?? "").slice(0, 600)))
      case "/api/tracker": { const go = await this.tracker(p, j); if (go) return send(200, { go }); return send(200, { me: this.me(this.person(p.id)!), link: await m.link() }) }
      case "/api/chat": if (j.clear !== true) break; await m.clearChat(); return send(200, OK)
    }
    throw new Refuse(404, "Not found")
  }
}
