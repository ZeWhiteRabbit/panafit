import { useSyncExternalStore } from "react"

/** 1 = Alex's private edition, 2 = PanaFit with accounts, 0 = the preview: PanaFit with pretend accounts and sample data. */
const ED = window.FIT_SERVER ?? 0
export const personal = ED === 1, demo = ED === 0, APP = "PanaFit"
export type Me = { email: string; name: string | null; username: string | null; dob: string | null; age: number | null; health: boolean; ai: boolean; aiWeight: boolean; aiPatterns?: boolean; aiReady: boolean; /** The service whose data must not go to an AI. */ aiShut?: string; step: "policy" | "about" | "consent" | "goal" | "plan" | "watch" | "ready"; watch: boolean; tracker?: string; /** Which trackers this person can connect today. */ trackers?: string[]; trackerBad?: boolean; history: boolean; owner: boolean; emailOk?: boolean; two?: boolean; twoLeft?: number; mail?: boolean; notice?: string; version?: string; invites?: number | null; /** The day the account was made. */ since?: string; news?: boolean }
/** Whether this person can connect a tracker today. The server decides which. */
export const canConnect = () => demo || !!me?.trackers?.length
/** Which ones. The preview shows them all. */
export const openTrackers = (m: Me) => (demo ? EVERY : m.trackers ?? [])
/** Somebody comes back from Google without a connection, or with only a part of it: #tracker-no-why. */
export const returned = (() => { const x = /^#(tracker|watch)-no-([a-z]+)$/.exec(location.hash); if (x) history.replaceState(null, "", "#" + x[1]); return { why: x?.[2] ?? "" } })()
/** An error whose text can be shown as it is. */
export class Say extends Error {}

let me: Me | null = null
const subs = new Set<() => void>()
export const who = () => me
export const useMe = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, who)
export const setMe = (m: Me | null) => {
  // signing out reloads the page, so nothing of this person stays in memory for the next one
  if (me && !m) { me = null; try { Object.keys(localStorage).filter((k) => /^(fit|panafit)\./.test(k)).forEach((k) => localStorage.removeItem(k)) } catch { /* private window */ } location.hash = "welcome"; return location.reload() }
  me = m; subs.forEach((f) => f())
}

export async function call(path: string, body?: unknown): Promise<any> {
  if (demo) return pretend(path, body as any)
  let r: Response
  try { r = await fetch(path, body === undefined ? undefined : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) } catch { throw new Say("No connection. Check your internet and try again.") }
  const j = await r.json().catch(() => ({}))
  if (r.status === 401) setMe(null)
  if (!r.ok) throw new Say(j.error || "Something went wrong. Try again.")
  if ("me" in j) setMe(j.me)
  return j
}
export const say = (e: unknown) => (e instanceof Say ? e.message : "Something went wrong. Try again.")
export const ageOf = (y: number, m: number, d: number) => { const t = new Date(); return t.getFullYear() - y - (t.getMonth() + 1 < m || (t.getMonth() + 1 === m && t.getDate() < d) ? 1 : 0) }

// ---- the preview's pretend server: everything stays in this browser, nothing is sent
const K = "panafit.me", keep = (m: Me | null) => { try { m ? localStorage.setItem(K, JSON.stringify(m)) : localStorage.removeItem(K) } catch { /* private window */ } setMe(m); return { me: m } }, EVERY = ["galaxy", "garmin", "fitbit", "polar", "withings"]
let guests: { code: string; made: number; until: number }[] = []
async function pretend(path: string, b: any = {}): Promise<any> {
  await new Promise((f) => setTimeout(f, 250))
  const m = me, [p, q] = path.split("?")
  if (p === "/api/me") { let s: Me | null = null; try { s = JSON.parse(localStorage.getItem(K) ?? "null"); if (s) s.invites = 3 } catch { /* private window */ } setMe(s); return { me: s } }
  const mailOk = (e: string) => { if (!/^\S+@\S+\.\S{2,}$/.test(e ?? "")) throw new Say("That does not look like an email address.") }, passOk = (x: string) => { if ((x ?? "").length < 10) throw new Say("Use at least 10 characters for your password.") }
  if (p === "/api/auth/pin") return {}
  if (p === "/api/auth/check" || p === "/api/auth/join") {
    mailOk(b.email); if (String(b.invite).replace(/\W/g, "").length !== 8) throw new Say("That invite code is not valid. Check it, or ask the person who gave it to you.")
    if (p.endsWith("check")) return { pin: true }
    passOk(b.password); if (!b.policy) throw new Say("Confirm the terms of use and the privacy policy.")
    return keep({ email: b.email, name: null, username: null, dob: null, age: null, health: false, ai: false, aiWeight: false, aiReady: true, step: "about", watch: false, history: false, owner: true, invites: 3, mail: true, emailOk: true, news: !!b.news })
  }
  if (p === "/api/auth/login" || p === "/api/auth/reset") { mailOk(b.email); throw new Say("The preview keeps no accounts after you sign out. Choose Create account instead.") }
  if (p === "/api/auth/ask") { mailOk(b.email); return { mail: true } }
  if (p === "/api/password") { passOk(b.new); return {} }
  if (p === "/api/username") { const u = decodeURIComponent(q.slice(2)); return !/^\w{3,20}$/.test(u) ? { ok: false, why: "Use 3 to 20 letters, numbers or underscores." } : ["dana", "admin", "panafit"].includes(u.toLowerCase()) ? { ok: false, why: `@${u} is taken.` } : { ok: true, why: "" } }
  if (p === "/api/news-off") { if (m) keep({ ...m, news: false }); return {} }
  if (p === "/api/auth/out" || p === "/api/delete") return keep(null)
  if (!m) throw new Say("Sign in again.")
  if (p === "/api/profile") {
    const [y, mo, d] = [+b.year, +b.month, +b.day], t = new Date(y, mo - 1, d), age = ageOf(y, mo, d)
    if (!b.name.trim()) throw new Say("Enter your name.")
    if (!(y > 1900) || t.getMonth() !== mo - 1 || t.getDate() !== d || age < 0) throw new Say("Check your date of birth.")
    if (age < 18) throw new Say(`${APP} is only for people aged 18 or older.`)
    const u = await pretend("/api/username?u=" + encodeURIComponent(b.username)); if (!u.ok) throw new Say(u.why)
    return keep({ ...m, name: b.name.trim(), username: b.username, age, dob: `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`, step: m.step === "about" ? "consent" : m.step })
  }
  if (p === "/api/consent") return b.health === false ? keep({ ...m, health: false, ai: false, aiWeight: false, aiPatterns: false, history: false, step: "consent" }) : keep({ ...m, health: true, ai: b.ai ?? m.ai, aiWeight: (b.ai ?? m.ai) && (b.aiWeight ?? m.aiWeight ?? false), aiPatterns: (b.ai ?? m.ai) && (b.aiPatterns ?? m.aiPatterns ?? false), step: m.step === "consent" ? "goal" : m.step })
  if (p === "/api/onboard") return keep({ ...m, step: b.step === "goal" ? (m.step === "goal" ? "plan" : m.step) : b.step === "plan" ? (m.step === "plan" ? "watch" : m.step) : "ready" })
  if (p === "/api/news") return keep({ ...m, news: b.on })
  if (p === "/api/invites") {
    const t = Math.round(Date.now() / 1000), L = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", some = () => Array.from({ length: 4 }, () => L[Math.floor(Math.random() * L.length)]).join("")
    if (b.make) guests = [{ code: `${some()}-${some()}`, made: t, until: t + 14 * 86400 }, ...guests]
    if (b.drop) guests = guests.filter((x) => x.code !== b.drop)
    const left = 3 - guests.length; if (b.make || b.drop) keep({ ...m, invites: left })
    return { most: 3, left, days: 14, closed: "", list: guests }
  }
  if (p === "/api/two") {
    if (b.off) { keep({ ...m, two: false }); return {} }
    if (b.code) { keep({ ...m, two: true, twoLeft: 8 }); return { codes: ["AB2C-D3EF", "GH4J-K5LM", "NP6Q-R7ST", "UV8W-X9YZ", "BC3D-E4FG", "HJ5K-L6MN", "PQ7R-S8TU", "VW9X-Y2ZA"] } }
    return { secret: "PREVIEWONLYPREVIEWONLYPREVIEWONL", link: "#set-login" }
  }
  if (p === "/api/tracker") {
    if (b.key != null && String(b.key).trim().length < 8) throw new Say("That does not look like a key. Copy it again from Garmin.")
    const on = b.off ? false : b.service != null || m.watch, service = b.service ?? m.tracker ?? "garmin"
    if (b.service != null || b.off) keep({ ...m, watch: on, tracker: on ? service : "" })
    return { link: on ? { service, last: Math.round(Date.now() / 1000), back: "", done: true, bad: false, busy: false } : null }
  }
  if (p === "/api/import") { if (b.last) keep({ ...m, history: true }); return {} }
  return {}
}
