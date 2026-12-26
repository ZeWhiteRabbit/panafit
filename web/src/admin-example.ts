import versions from "./lib/versions.json"
import admins from "./lib/admin-versions.json"
import type { Model, View } from "./admin"
import { wrong } from "./lib/letter"
import type { Stats } from "./stats"

/** What the preview shows: made-up people and numbers. Actions change this copy only. */
const now = Math.floor(Date.now() / 1000), H = 3600, D = 24 * H, id = (n: number) => String(n).padStart(32, "0")
const person = (n: number, name: string | null, username: string | null, email: string, joined: number, seen: number, step: string, ai: number, more = {}) => ({ id: id(n), email, name, username, joined: now - joined * D, seen: now - Math.round(seen * H), step, paused: false, owner: false, ai, policy: true, email_ok: n !== 7, news: [3, 4, 8, 12].includes(n), asked: null as number | null, code: "RUNN-4K7Q", alias: "Friends", here: step === "ready" ? Math.max(2, Math.round(joined * (seen > 100 ? 0.3 : seen > 20 ? 0.45 : 0.8))) : 1, tag: (n * 2654435 + 1118481).toString(16).slice(0, 6), ...more })
const SWIM = { code: "SWEM-9TXA", alias: "Swim club" }, NONE = { code: "HX7P-3DWM", alias: "" }
const MODELS: Model[] = [["claude-haiku-5-5", "Claude Haiku 5.5", "haiku", 0.1, 0.5], ["claude-sonnet-5-6", "Claude Sonnet 5.6", "sonnet", 2, 10], ["claude-opus-5-6", "Claude Opus 5.6", "opus", 4, 20], ["claude-fable-5-2", "Claude Fable 5.2", "fable", 8, 40]].map(([id, name, line, a, b]) => ({ id, name, line, price: [a, b] }) as Model)
export const example: View = {
  now, url: "https://panafit.panalabs.xyz", places: [15, 25],
  members: [person(1, "Alex", "alex", "alex@example.com", 24, 0.1, "ready", 38, { owner: true, two: true, code: "", alias: "" }), person(2, "Dana", "dana_swims", "dana@example.com", 22, 3, "ready", 41, SWIM), person(3, "Tom", "tom", "tom@example.com", 21, 26, "ready", 12), person(4, "Maya", "mayaruns", "maya@example.com", 19, 9, "ready", 27), person(5, "Leo", "leo", "leo@example.com", 18, 290, "ready", 0, { paused: true }),
    person(6, "Iris", "iris_k", "iris@example.com", 17, 14, "ready", 19, SWIM), person(7, "Omar", "omar", "omar@example.com", 15, 220, "ready", 3, SWIM), person(8, "Eleni", "eleni", "eleni@example.com", 13, 5, "ready", 22), person(9, "Marc", "marc_rides", "marc@example.com", 12, 31, "ready", 8), person(10, "Sofia", "sofia", "sofia@example.com", 9, 50, "ready", 6, { ...SWIM, asked: now - 2 * H }), person(11, "Ben", "ben", "ben@example.com", 8, 7, "ready", 15), person(12, "Lena", "lena", "lena@example.com", 6, 12, "ready", 9, { code: "MAYA-2F6K", alias: "Invited by @mayaruns" }), person(13, "Paul", "paul", "paul@example.com", 4, 80, "goal", 0, NONE), person(14, "Rita", "rita", "rita@example.com", 3, 60, "consent", 0, SWIM), person(15, null, null, "nina@example.com", 1, 22, "about", 0)],
  codes: [{ code: "HX7P-3DWM", alias: "", used: 1, on: true, made: now - 7 * D }, { code: "SWEM-9TXA", alias: "Swim club", used: 5, on: true, made: now - 22 * D }, { code: "RUNN-4K7Q", alias: "Friends", used: 7, on: true, made: now - 23 * D }, { code: "TEST-8MRC", alias: "First test", used: 0, on: false, made: now - 24 * D }],
  settings: { join_off: false, ai_off: false, ai_told: true, notice: "", debug: false, mail: true, guests: 3 }, guests: [{ by: "@dana_swims", made: now - 2 * D, until: now + 12 * D, used: false, who: "" }, { by: "@mayaruns", made: now - 7 * D, until: now - 6 * D, used: true, who: "@lena" }], letters: [{ at: now - 2 * D, kind: "news", subject: "New in PanaFit: Bring a friend", sent: 4, failed: 0 }, { at: now - 11 * D, kind: "note", subject: "PanaFit takes a short break", sent: 11, failed: 0 }], readers: { note: 12, news: 4 }, mail: { from: "panafit@panalabs.xyz", bad: null }, ai: { key: true, from: "page", last: "x4Tq", models: { coach: "claude-sonnet-5-6", rest: "claude-sonnet-5-6" }, prices: { "claude-sonnet-5-6": [2, 10] }, each: 15, all: 300, days: [4, 7, 3, 9, 6, 2, 11, 8, 5, 12, 9, 7, 14, 6] },
  system: { version: versions[0].version, admin: admins[0].version, started: now - 2 * D, steps: [1, 1], data: 9.4e6, place: "eu", errors: [] },
  restore: { from: now - 24 * D, undo: null },
  releases: [{ at: now - 2 * D, version: versions[0].version, was: versions[1].version, admin: admins[0].version }, { at: now - 24 * D, version: versions[1].version, was: null, admin: null }], versions, admins,
  log: [{ at: now - 5 * H, what: "Connected an Anthropic key", who: "" }, { at: now - 7 * D, what: "Paused", who: "@leo" }, { at: now - 9 * D, what: "Made a password reset for", who: "@tom" }, { at: now - 22 * D, what: "Made an invite code", who: "" }],
}
const stamp = (h: number) => { const d = new Date((now - h * H) * 1000); return d.toLocaleDateString("sv") + " " + d.toLocaleTimeString("sv") }
const LINES = [[49, `INFO  version ${versions[0].version} was=${versions[1].version}`], [7, "WARN  ai failed 529 member=6532ff ms=2140 asked=8812"], [3, "INFO  ai end_turn member=39b4d2 ms=6210 asked=9120 read=2417 wrote=388"], [0.4, "ERROR phone: TypeError: Cannot read '...' | index:12:4410 screen=plan version=0.16.0 member=10e6f4"]] as const
let v = example
/** Made-up use of a small beta, the same at every look: it follows the members of the example. */
function use(days: number): Stats {
  const day = (n: number) => new Date(Date.now() - n * 864e5).toLocaleDateString("sv"), step = days > 30 ? 7 : 1, wave = (i: number) => ((i * 7 + 3) % 5) / 5
  const who = example.members.filter((m) => !m.owner).map((m, i) => ({ joined: Math.round((now - m.joined) / D), gone: Math.floor((now - m.seen!) / D), keen: [0.85, 0.5, 0.75, 0.5, 0.8, 0.4, 0.7, 0.45, 0.6, 0.75, 0.8, 0.5, 0.5, 1][i] })), came = (p: number, n: number) => { const w = who[p]; return n <= w.joined && n >= w.gone && (n === w.joined || n === w.gone || ((n * 37 + p * 53) % 100) / 100 < w.keen) }
  const line = <T,>(f: (n: number[]) => T) => Array.from({ length: Math.ceil(days / step) }, (_, i) => { const end = (Math.ceil(days / step) - 1 - i) * step, l = Array.from({ length: step }, (_, k) => end + k); return { d: day(end + step - 1), to: day(end), n: f(l) } })
  const count = (l: number[]) => who.filter((_, p) => l.some((n) => came(p, n))).length, range = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => a + i), asked = (n: number) => (n <= 21 ? example.ai.days[13 - (n % 14)] : 0), ai = line((l) => l.reduce((a, n) => a + asked(n), 0)), k = days === 7 ? 0.42 : 1, was = days === 7 ? 0.36 : null
  const c = (o: Record<string, number>) => Object.entries(o).map(([key, n]) => ({ k: key, n: Math.round(n * k), was: was ? Math.round(n * was * (0.8 + wave(n) / 2)) : null })).sort((a, b) => b.n - a.n), total = ai.reduce((a, x) => a + x.n, 0)
  const kinds = ([["coach", 0.68, 2600, 420], ["plan", 0.1, 3900, 2900], ["insights", 0.12, 2300, 900], ["check", 0.07, 1900, 260], ["patterns", 0.03, 9800, 700]] as const).map(([key, p, a, b]) => { const n = Math.max(1, Math.round(total * p)); return { k: key, n, in: n * a, out: n * b, model: "", cost: (n * a * 2 + n * b * 10) / 1e6 } }).sort((a, b) => b.cost - a.cost), cost = kinds.reduce((a, x) => a + x.cost, 0)
  const fresh = example.members.filter((m) => !m.owner && now - m.joined < days * D), order = ["about", "consent", "goal", "plan", "watch", "ready"], codes = [...new Set(fresh.map((m) => m.alias || m.code))]
  const steps = ["created", "profile_at", "health_at", "goal_at", "plan_at", "done_at"].map((key, i) => ({ k: key, n: fresh.filter((m) => order.indexOf(m.step) >= i).length, lost: 0, time: [null, 74, 48, 96, 21, 17][i] })); steps.forEach((x, i) => { x.lost = i ? steps[i - 1].n - x.n : 0 })
  const back = [1, 2, 3, 4].map((week) => { const l = who.map((w, p) => ({ ...w, p })).filter((w) => w.joined >= 7 * week + 6); return { week, of: l.length, n: l.filter((w) => range(w.joined - 7 * week - 6, w.joined - 7 * week + 1).some((n) => came(w.p, n))).length } })
  return {
    days, since: day(24), few: 3, enough: true, members: { all: who.length, active: count(range(0, days)), was: days === 7 ? count(range(7, 14)) : null, new: fresh.length, week: 4.1 }, active: line(count), back,
    onboarding: { steps, time: 268, right: fresh.length + 2, wrong: days === 7 ? 1 : 4, deleted: days === 7 ? 0 : 1, ai: days === 7 ? null : [9, 11], codes: codes.map((t) => { const l = fresh.filter((m) => (m.alias || m.code) === t); return { t, n: l.length, done: l.filter((m) => m.step === "ready").length, active: l.filter((m) => now - m.seen! < 7 * D).length } }).sort((a, b) => b.n - a.n) },
    screens: c({ today: 512, ready: 236, sleep: 171, coach: 164, plan: 138, insights: 97, workouts: 89, hrv: 73, goals: 57, health: 54, habits: 42, workout: 39, weight: 37, settings: 34, stress: 21, steps: 19, calories: 16, battery: 11, news: 14, build: 9, insight: 32 }), did: c({ question: 128, habit: 114, weight: 41, sleep: 38, goals: 19, newplan: 14, layout: 11, plan: 12 }),
    hours: [2, 0, 0, 0, 0, 9, 41, 78, 59, 21, 18, 17, 34, 22, 16, 15, 19, 37, 42, 61, 74, 56, 23, 9].map((n) => Math.round(n * k)), rated: days === 7 ? [11, 2] : [31, 8], changes: days === 7 ? [2, 1] : [7, 3],
    ai: { kinds, cost, was: days === 7 ? cost * 0.86 : null, n: kinds.reduce((a, x) => a + x.n, 0), failed: 2, ms: 6400, people: 12, line: ai },
    server: { n: Math.round(48420 * k), bad: 3, slow: 4, phone: 2, ms: 14 }, size: Array.from({ length: Math.min(days, 24) }, (_, i, a = Math.min(days, 24)) => ({ d: day(a - 1 - i), n: 9.4e6 - (a - 1 - i) * 2.1e5 })),
  }
}
const letters = (n: number) => Array.from({ length: n }, () => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 31)]).join("")
export async function pretend(path: string, b: any = {}): Promise<any> {
  await new Promise((f) => setTimeout(f, 200))
  if (path.startsWith("/api/admin/stats")) return use(+path.split("=")[1])
  if (path === "/api/admin/models") return { models: MODELS }
  if (path === "/api/admin/log") return { lines: LINES.map(([h, t]) => `${stamp(h)} ${t}`) }
  if (path !== "/api/admin" || !b.do) return v
  const m = v.members.find((x) => x.id === b.id), who = m ? (m.username ? "@" + m.username : m.email) : "", log = (what: string, w = "") => ({ log: [{ at: Math.floor(Date.now() / 1000), what, who: w }, ...v.log] }), set = (x: object) => v.members.map((y) => (y === m ? { ...y, ...x } : y)), more: any = {}
  const no = (t: string) => { throw Object.assign(new Error(t), { code: 400 }) }, twin = (a: string, c = "") => a && v.codes.some((x) => x.code !== c && x.alias.toLowerCase() === a.toLowerCase()) && no("Another code already has that alias.")
  if (b.do === "code") { twin(b.alias); v = { ...v, codes: [{ code: letters(4) + "-" + letters(4), alias: b.alias, used: 0, on: true, made: Math.floor(Date.now() / 1000) }, ...v.codes], ...log("Made an invite code") } }
  else if (b.do === "code_on") v = { ...v, codes: v.codes.map((c) => (c.code === b.code ? { ...c, on: b.value } : c)), ...log(b.value ? "Enabled an invite code" : "Disabled an invite code") }
  else if (b.do === "alias") { twin(b.alias, b.code); v = { ...v, codes: v.codes.map((c) => (c.code === b.code ? { ...c, alias: b.alias } : c)), members: v.members.map((x) => (x.code === b.code ? { ...x, alias: b.alias } : x)), ...log("Renamed an invite code") } }
  else if (b.do === "key") { if (b.key && !/^sk-ant-[\w-]{3,}$/.test(b.key)) no("That does not look like an Anthropic key. It starts with sk-ant-."); v = { ...v, ai: { ...v.ai, key: !!b.key, from: b.key ? "page" : "", last: b.key.slice(-4) }, ...log(b.key ? "Connected an Anthropic key" : "Removed the Anthropic key") } }
  else if (b.do === "model") v = { ...v, ai: { ...v.ai, models: { ...v.ai.models, [b.for]: b.model }, prices: { ...v.ai.prices, [b.model]: b.price } }, ...log(`Set the model for ${b.for === "coach" ? "the coach" : "plans and insights"}: ${b.model}`) }
  else if (b.do === "letter") { const w = wrong(b); if (w) no(w); if (!b.test) { const n = b.kind === "one" ? 1 : v.readers[b.kind as "note" | "news"]; more.mailed = { sent: n, failed: 0 }; v = { ...v, letters: [{ at: Math.floor(Date.now() / 1000), kind: b.kind, subject: b.subject, sent: n, failed: 0 }, ...v.letters], ...log(b.kind === "one" ? "Wrote an email to" : `Sent ${b.kind === "news" ? "news" : "an email"} to ${n} members`, who) } } }
  else if (b.do === "debug") v = { ...v, settings: { ...v.settings, debug: b.value } }
  else if (b.do in v.settings) v = { ...v, settings: { ...v.settings, [b.do]: typeof b.value === "string" ? b.value.trim() : b.value }, ...log(b.do === "guests" ? (b.value ? `Set the invites for each member to ${b.value}` : "Members can no longer invite") : b.do === "notice" ? "Changed the message to members" : b.do === "mail" ? (b.value ? "Switched on emails to members" : "Switched off emails to members") : b.do === "ai_told" ? (b.value ? "Said that the data protection commissioner was told about AI" : "Closed AI for other members") : b.do === "ai_off" ? (b.value ? "Switched AI off for everybody" : "Switched AI on again") : b.value ? "Closed new accounts" : "Opened new accounts") }
  else if (b.do === "resetcode") { more.reset = letters(4) + "-" + letters(4); v = { ...v, members: set({ asked: null }), ...log("Made a password reset for", who) } }
  else if (b.do === "signout") v = { ...v, ...log("Signed out all devices of", who) }
  else if (b.do === "two_off") v = { ...v, members: set({ two: false }), ...log("Switched off the second login step of", who) }
  else if (b.do === "pause" || b.do === "resume") v = { ...v, members: set({ paused: b.do === "pause" }), ...log(b.do === "pause" ? "Paused" : "Opened again", who) }
  else if (b.do === "delete") { if (b.confirm.trim().replace("@", "").toLowerCase() !== (m!.username ?? m!.email).toLowerCase()) throw Object.assign(new Error("That does not match."), { code: 400 }); v = { ...v, places: [v.places[0] - 1, v.places[1]], members: v.members.filter((x) => x !== m), ...log("Deleted a member and their data", "a former member") } }
  else if (b.do === "restore" || b.do === "undo") more.restarting = true
  return { ...v, ...more }
}
