import { createHmac } from "node:crypto"
import { wall } from "./env"

/** Services that keep somebody's health data, and how PanaFit reads them. Every reader returns the same shape, so the rest of the app does not know where a number came from. */
type O = Record<string, any>
export type Found = { days: O[]; acts: O[]; weights: O[] }
/** key: the service refuses the access, so the person has to do something. later: a pause helps. */
export class Trouble extends Error { constructor(public kind: "key" | "later", why: string) { super(why) } }
/** key: some services give a new lasting access each time. It replaces the old one. */
export type Token = { text: string; until: number; key?: string }
export interface Service {
  name: string
  /** Days asked for at once. */
  span: number
  /** Turns what the person gave us into a short-lived token. */
  token(key: string): Promise<Token>
  /** Everything between two days, both included. */
  pull(token: string, from: string, to: string): Promise<Found>
}

const wait = (ms: number) => new Promise((f) => setTimeout(f, ms))
const dig = (o: any, ...ks: string[]) => ks.reduce((x, k) => (x && typeof x === "object" ? x[k] : undefined), o)
const list = (x: unknown): O[] => (Array.isArray(x) ? x.filter((o) => o && typeof o === "object") : [])
async function ask(url: string, init: RequestInit): Promise<Response> {
  let r: Response
  try { r = await fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(45_000) }) } catch { throw new Trouble("later", "no answer") }
  if (r.status === 408 || r.status === 429 || r.status >= 500) { await r.body?.cancel(); throw new Trouble("later", `HTTP ${r.status}`) }
  return r
}

/** Garmin's Personal API: a key that people create for their own data. Garmin allows it for one's own use only, so the Hub accepts it for the owner and nobody else.
 *  Members will need Garmin's Connect Developer Program. Specification: https://developer.garmin.com/gc-developer-program/personal/swagger-docs/ */
export function garmin(base = "https://personal.connectapi.garmin.com", pause = 1000): Service {
  const head = { "User-Agent": "panafit" }
  async function get(token: string, path: string, need = false): Promise<any> {
    await wait(pause)
    const r = await ask(base + path, { headers: { ...head, Accept: "application/json", Authorization: "Bearer " + token } })
    if (r.status === 401 || r.status === 403) { await r.body?.cancel(); throw new Trouble("key", `HTTP ${r.status}`) }
    if (r.status !== 200) { await r.body?.cancel(); if (need && r.status !== 204 && r.status !== 404) throw new Trouble("later", `HTTP ${r.status}`); return null }      // nothing recorded, or a kind of data this watch does not have
    const t = await r.text()
    try { return t ? JSON.parse(t) : null } catch { throw new Trouble("later", "not JSON") }
  }
  return {
    name: "Garmin", span: 28,
    async token(key) {
      const r = await ask(base + "/personalapitoken-service/personal-api/personal-api-key/token", { method: "POST", headers: { ...head, Accept: "*/*", Authorization: "ApiKey " + key } }), text = (await r.text()).trim()
      if (r.status !== 200 || !text || text.length > 20_000 || /\s/.test(text)) throw new Trouble("key", `HTTP ${r.status}`)
      let until = Date.now() / 1000 + 6 * 3600
      try { const x = JSON.parse(atob(text.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/"))).exp; if (typeof x === "number") until = x } catch { /* not a readable token: ask again in six hours */ }
      return { text, until }
    },
    async pull(token, from, to) {
      const days = new Map<string, O>(), set = (d: unknown, o: O) => { if (typeof d === "string") days.set(d, { ...days.get(d), date: d, ...Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === "number")) }) }
      for (const s of list(dig(await get(token, `/usersummary-service/v2/dailysummaries?startDate=${from}&endDate=${to}`, true), "data")))
        set(s.calendarDate, { steps: dig(s, "movement", "steps", "value"), act: dig(s, "calories", "burnedActive"), rest: dig(s, "calories", "burnedResting"), rhr: dig(s, "heartRate", "restingValue"), mod: dig(s, "intensityMinutes", "moderate"), vig: dig(s, "intensityMinutes", "vigorous"),
          stress: dig(s, "stress", "avgLevel"), battery: dig(s, "bodyBattery", "latestValue") ?? dig(s, "bodyBattery", "endOfDayValue"), bmax: dig(s, "bodyBattery", "maxValue") })
      for (const s of list(await get(token, `/sleep-service/sleep/dailySleepSummariesByDate?startDate=${from}&endDate=${to}`))) if (s.sleepTimeSeconds > 0) set(s.calendarDate, { sleep: s.sleepTimeSeconds / 3600, deep: (s.deepSleepSeconds || 0) / s.sleepTimeSeconds })
      for (const s of list(dig(await get(token, `/hrv-service/hrv/daily/${from}/${to}`), "hrvSummaries"))) set(s.calendarDate, { hrv: s.lastNightAvg })
      const weights = list(dig(await get(token, `/weight-service/weight/range/${from}/${to}`), "dailyWeightSummaries")).flatMap((s) => { const w = dig(s, "latestWeight", "weight"); return typeof w === "number" ? [{ date: s.summaryDate, kg: w > 1000 ? w / 1000 : w }] : [] })
      const acts: O[] = []
      for (let start = 0; start < 1000; start += 50) {
        const page = list(await get(token, `/activitylist-service/activities/search/activities?start=${start}&limit=50&startDate=${from}&endDate=${to}`, true))
        for (const x of page) if (x.activityId && x.startTimeLocal && !x.parentId) {      // the parts of a triathlon are inside the whole
          const type = String(dig(x, "activityType", "typeKey") || "other")
          acts.push({ id: x.activityId, date: String(x.startTimeLocal).replace(" ", "T").slice(0, 19), type, title: String(x.activityName || type.replace(/_/g, " ")), min: (x.duration || 0) / 60, hr: Math.round(x.averageHR || 0), max: Math.round(x.maxHR || 0), km: Math.round((x.distance || 0) / 10) / 100, cal: Math.round(x.calories || 0) })
        }
        if (page.length < 50) break
      }
      return { days: [...days.values()], acts, weights }
    },
  }
}

// ---------------------------------------------------------------- Fitbit and Galaxy, both through Google
/** Fitbit and Pixel Watch keep their data at Google. Samsung has no address on the internet that an app could ask: a Galaxy Watch reaches us when its owner lets Samsung Health share with the Google Health app.
 *  So there is one connection with two names. Specification: https://developers.google.com/health/reference/rest */
const FAMILY = { fitbit: { name: "Fitbit", all: "google-wearables", typed: "google-sources" }, galaxy: { name: "Samsung Health", all: "all-sources", typed: "all-sources" } } as const
export type Keys = { [K in "GOOGLE" | "POLAR" | "WITHINGS" as `${K}_${"ID" | "SECRET" | "BASE"}`]?: string }
const SCOPES = ["activity_and_fitness", "health_metrics_and_measurements", "sleep"].map((x) => `https://www.googleapis.com/auth/googlehealth.${x}.readonly`)      // reading only
const where = (e: Keys) => (e.GOOGLE_BASE ? { auth: e.GOOGLE_BASE + "/auth", token: e.GOOGLE_BASE + "/token", revoke: e.GOOGLE_BASE + "/revoke", api: e.GOOGLE_BASE } : { auth: "https://accounts.google.com/o/oauth2/v2/auth", token: "https://oauth2.googleapis.com/token", revoke: "https://oauth2.googleapis.com/revoke", api: "https://health.googleapis.com" })
const form = (o: Record<string, string>): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(o).toString() })
const json = async (r: Response): Promise<O> => { try { const x = await r.json(); return x && typeof x === "object" ? (x as O) : {} } catch { return {} } }
const amount = (x: unknown) => { const n = typeof x === "string" && x.trim() ? Number(x) : x; return typeof n === "number" && Number.isFinite(n) ? n : undefined }      // Google writes whole numbers as text
const two = (n: unknown) => String(amount(n) ?? 0).padStart(2, "0")
const dated = (d: any) => (amount(d?.year) && amount(d?.month) && amount(d?.day) ? `${d.year}-${two(d.month)}-${two(d.day)}` : undefined)
const timed = (c: any) => { const d = dated(c?.date); return d && `${d}T${two(c.time?.hours)}:${two(c.time?.minutes)}:${two(c.time?.seconds)}` }
const civil = (d: string) => { const [year, month, day] = d.split("-").map(Number); return { date: { year, month, day } } }
const later = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10)
/** Google names things with long texts, and the app counts workouts with numbers. The same text always gives the same number. */
async function numbered(text: string) { const b = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))); return b.subarray(0, 6).reduce((n, x) => n * 256 + x, 0) + 1 }

/** The address at Google where somebody says yes. */
function askGoogle(e: Keys, back: string, state: string, challenge: string) {
  return `${where(e).auth}?${new URLSearchParams({ client_id: e.GOOGLE_ID!, redirect_uri: back, response_type: "code", scope: SCOPES.join(" "), access_type: "offline", prompt: "consent", state, code_challenge: challenge, code_challenge_method: "S256" })}`
}
/** Turns the code that comes back into a lasting access. all: whether every kind of data was allowed. */
async function fromGoogle(e: Keys, back: string, code: string, verifier: string): Promise<{ key: string; all: boolean }> {
  const r = await ask(where(e).token, form({ client_id: e.GOOGLE_ID!, client_secret: e.GOOGLE_SECRET!, code, code_verifier: verifier, grant_type: "authorization_code", redirect_uri: back })), x = await json(r)
  if (r.status !== 200 || typeof x.refresh_token !== "string" || typeof x.access_token !== "string") throw new Trouble("key", `code ${r.status} ${String(x.error ?? "").replace(/[^a-z_]/g, "").slice(0, 40)}`)
  const got = String(x.scope ?? "").split(" ")
  if (!got.includes(SCOPES[0]!)) { await leaveGoogle(e, x.refresh_token); throw new Trouble("key", "scope") }
  const today = new Date().toISOString().slice(0, 10), t = await ask(`${where(e).api}/v4/users/me/dataTypes/steps/dataPoints:dailyRollUp`, { method: "POST", headers: { Authorization: "Bearer " + x.access_token, "Content-Type": "application/json" }, body: JSON.stringify({ range: { start: civil(today), end: civil(later(today, 1)) } }) })
  if (t.status !== 200) { const why = String(dig(await json(t), "error", "status") ?? "").replace(/[^A-Z_]/g, "").slice(0, 40); await leaveGoogle(e, x.refresh_token); throw new Trouble("key", `account ${t.status} ${why}`) }
  await t.body?.cancel()
  return { key: x.refresh_token, all: SCOPES.every((s) => got.includes(s)) }
}
/** Gives the access back. If Google does not answer, our copy is deleted all the same. */
async function leaveGoogle(e: Keys, key: string) { try { await (await ask(where(e).revoke, form({ token: key }))).body?.cancel() } catch { /* nothing more to do */ } }

function google(brand: keyof typeof FAMILY, e: Keys, pause = 120): Service {
  const { name, all, typed } = FAMILY[brand], api = where(e).api
  return {
    name, span: 14,                                                 // the most that Google adds up at once
    async token(key) {
      const r = await ask(where(e).token, form({ client_id: e.GOOGLE_ID ?? "", client_secret: e.GOOGLE_SECRET ?? "", refresh_token: key, grant_type: "refresh_token" })), x = await json(r)
      if (r.status === 200 && typeof x.access_token === "string") return { text: x.access_token, until: Date.now() / 1000 + (amount(x.expires_in) ?? 3600) }
      throw new Trouble(x.error === "invalid_grant" ? "key" : "later", `token ${r.status} ${String(x.error ?? "").replace(/[^a-z_]/g, "").slice(0, 40)}`)      // anything else is our own fault, not the person's
    },
    async pull(token, from, to) {
      const end = later(to, 1), days = new Map<string, O>(); let asked = 0, refused = 0
      const set = (d: string | undefined, o: O) => { if (d && d >= from && d <= to) days.set(d, { ...days.get(d), date: d, ...Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === "number")) }) }
      /** All pages of one kind of data. Somebody can allow some kinds and not others. */
      const every = async (kind: string, how: "dailyRollUp" | "reconcile", family: string, filter = "", size = 0): Promise<O[]> => {
        const out: O[] = [], base = `${api}/v4/users/me/dataTypes/${kind}/dataPoints:${how}`, dataSourceFamily = `users/me/dataSourceFamilies/${family}`; asked++
        for (let page = "", n = 0; n < 40; n++) {
          await wait(pause)
          const head = { Accept: "application/json", Authorization: "Bearer " + token }
          const r = how === "reconcile" ? await ask(`${base}?${new URLSearchParams({ dataSourceFamily, filter, ...(size ? { pageSize: String(size) } : {}), ...(page ? { pageToken: page } : {}) })}`, { headers: head })
            : await ask(base, { method: "POST", headers: { ...head, "Content-Type": "application/json" }, body: JSON.stringify({ range: { start: civil(from), end: civil(end) }, windowSizeDays: 1, dataSourceFamily, ...(page ? { pageToken: page } : {}) }) })
          if (r.status === 401) { await r.body?.cancel(); throw new Trouble("key", "HTTP 401") }
          if (r.status === 403) { await r.body?.cancel(); refused++; return [] }
          if (r.status !== 200) { const why = String(dig(await json(r), "error", "status") ?? "").replace(/[^A-Z_]/g, "").slice(0, 40); throw new Trouble("later", `${kind} ${r.status} ${why}`) }
          const x = await json(r); out.push(...list(how === "reconcile" ? x.dataPoints : x.rollupDataPoints)); page = typeof x.nextPageToken === "string" ? x.nextPageToken : ""
          if (!page) break
        }
        return out
      }
      const daily = (kind: string) => every(kind, "dailyRollUp", all), on = (x: O) => dated(x.civilStartTime?.date), span = (field: string) => `${field} >= "${from}" AND ${field} < "${end}"`
      for (const x of await daily("steps")) set(on(x), { steps: amount(x.steps?.countSum) })
      for (const x of await daily("active-minutes")) { const l = list(x.activeMinutes?.activeMinutesRollupByActivityLevel), of = (k: string) => { const f = l.filter((o) => String(o.activityLevel).endsWith(k)); return f.length ? f.reduce((n, o) => n + (amount(o.activeMinutesSum) ?? 0), 0) : undefined }; if (l.length) set(on(x), { mod: of("MODERATE") ?? 0, vig: of("VIGOROUS") ?? 0 }) }
      for (const x of await daily("active-energy-burned")) set(on(x), { act: amount(x.activeEnergyBurned?.kcalSum) })
      for (const x of await daily("total-calories")) { const d = on(x), sum = amount(x.totalCalories?.kcalSum), act = d && days.get(d)?.act; if (sum !== undefined && typeof act === "number" && sum > act) set(d, { rest: sum - act }) }
      for (const x of await every("daily-resting-heart-rate", "reconcile", all, span("daily_resting_heart_rate.date"))) set(dated(x.dailyRestingHeartRate?.date), { rhr: amount(x.dailyRestingHeartRate?.beatsPerMinute) })
      for (const x of await every("daily-heart-rate-variability", "reconcile", all, span("daily_heart_rate_variability.date"))) set(dated(x.dailyHeartRateVariability?.date), { hrv: amount(x.dailyHeartRateVariability?.averageHeartRateVariabilityMilliseconds) || undefined })
      const nights = new Map<string, { main: boolean; min: number; deep?: number }>()
      for (const { sleep: s } of await every("sleep", "reconcile", all, span("sleep.interval.civil_end_time"), 25)) {
        const d = dated(s?.interval?.civilEndTime?.date), min = amount(s?.summary?.minutesAsleep), main = s?.metadata?.mainSleep === true, was = d && nights.get(d)
        if (!d || !min || s.metadata?.nap === true || (was && (was.main && !main || was.main === main && was.min >= min))) continue      // one night a day, the one that Google calls the main one, or else the longest
        nights.set(d, { main, min, deep: s.type === "STAGES" ? amount(list(s.summary?.stagesSummary).find((x) => x.type === "DEEP")?.minutes) ?? 0 : undefined })
      }
      for (const [d, n] of nights) set(d, { sleep: n.min / 60, deep: n.deep === undefined ? undefined : n.deep / n.min })
      const weights: O[] = [], acts: O[] = []
      for (const { weight: w } of await every("weight", "reconcile", typed, span("weight.sample_time.civil_time"))) { const d = dated(w?.sampleTime?.civilTime?.date), g = amount(w?.weightGrams); if (d && g) weights.push({ date: d, kg: g / 1000 }) }
      for (const x of await every("exercise", "reconcile", typed, span("exercise.interval.civil_start_time"), 25)) {
        const o = x.exercise, date = timed(o?.interval?.civilStartTime), m = o?.metricsSummary ?? {}; if (!date) continue
        const type = String(o.exerciseType || "other").toLowerCase(), active = amount(String(o.activeDuration ?? "").replace(/s$/, "")), whole = (Date.parse(o.interval.endTime) - Date.parse(o.interval.startTime)) / 1000
        acts.push({ id: await numbered(String(x.dataPointName ?? "").split("/").pop() || date + type), date, type, title: String(o.displayName || type.replace(/_/g, " ")), min: (active || whole || 0) / 60, hr: Math.round(amount(m.averageHeartRateBeatsPerMinute) ?? 0), km: Math.round((amount(m.distanceMillimeters) ?? 0) / 1e4) / 100, cal: Math.round(amount(m.caloriesKcal) ?? 0) })
      }
      if (refused === asked) throw new Trouble("key", "HTTP 403")
      return { days: [...days.values()], acts, weights }
    },
  }
}

// ---------------------------------------------------------------- Polar
const basic = (id = "", secret = "") => "Basic " + btoa(id + ":" + secret)
const lasting = (iso: unknown) => { const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?$/.exec(String(iso)); return m ? +(m[1] ?? 0) * 60 + +(m[2] ?? 0) + +(m[3] ?? 0) / 60 : 0 }      // PT1H2M3S, in minutes
const sum = (...x: unknown[]) => x.reduce<number>((n, v) => n + (amount(v) ?? 0), 0)
/** Polar AccessLink. The access lasts until somebody takes it back, so what we keep is "user:access". https://www.polar.com/accesslink-api/ */
const polarAt = (e: Keys) => (e.POLAR_BASE ? { auth: e.POLAR_BASE + "/auth", token: e.POLAR_BASE + "/token", api: e.POLAR_BASE } : { auth: "https://flow.polar.com/oauth2/authorization", token: "https://polarremote.com/v2/oauth2/token", api: "https://www.polaraccesslink.com" })
async function fromPolar(e: Keys, back: string, code: string, _: string, who: string) {
  const to = polarAt(e), r = await ask(to.token, { method: "POST", headers: { Authorization: basic(e.POLAR_ID, e.POLAR_SECRET), "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" }, body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: back }).toString() }), x = await json(r)
  if (r.status !== 200 || typeof x.access_token !== "string" || !x.x_user_id) throw new Trouble("key", `code ${r.status} ${String(x.error ?? "").replace(/[^a-z_]/g, "").slice(0, 40)}`)
  const key = `${x.x_user_id}:${x.access_token}`
  const j = await ask(to.api + "/v3/users", { method: "POST", headers: { Authorization: "Bearer " + x.access_token, "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ "member-id": who }) }); await j.body?.cancel()      // Polar wants to know under which name we keep this person: a number that says nothing
  if (j.status !== 200 && j.status !== 201 && j.status !== 409) { await leavePolar(e, key); throw new Trouble("key", `account ${j.status}`) }      // 409: was already here
  return { key, all: true }
}
async function leavePolar(e: Keys, key: string) { const [user, token] = key.split(/:(.*)/s); try { await (await ask(`${polarAt(e).api}/v3/users/${encodeURIComponent(user!)}`, { method: "DELETE", headers: { Authorization: "Bearer " + token } })).body?.cancel() } catch { /* our copy is deleted all the same */ } }
function polar(e: Keys, pause = 300): Service {
  const api = polarAt(e).api
  async function get(token: string, path: string): Promise<any> {
    await wait(pause)
    const r = await ask(api + path, { headers: { Accept: "application/json", Authorization: "Bearer " + token } })
    if (r.status === 401 || r.status === 403) { await r.body?.cancel(); throw new Trouble("key", `HTTP ${r.status}`) }
    if (r.status !== 200) { await r.body?.cancel(); if (r.status === 204 || r.status === 404) return null; throw new Trouble("later", `${path.split("?")[0]} ${r.status}`) }
    try { return await r.json() } catch { throw new Trouble("later", "not JSON") }
  }
  return {
    name: "Polar", span: 28,
    async token(key) { const text = key.split(/:(.*)/s)[1]; if (!text) throw new Trouble("key", "no access"); return { text, until: Date.now() / 1000 + 86400 } },
    async pull(token, from, to) {
      const days = new Map<string, O>(), acts: O[] = [], today = new Date().toISOString().slice(0, 10), inside = (d: unknown): d is string => typeof d === "string" && d.slice(0, 10) >= from && d.slice(0, 10) <= to
      const set = (d: unknown, o: O) => { if (inside(d)) days.set(d.slice(0, 10), { ...days.get(d.slice(0, 10)), date: d.slice(0, 10), ...Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === "number")) }) }
      const oldest = later(today, -363), start = from < oldest ? oldest : from                    // Polar gives one year of days
      if (start <= to) for (const x of list(await get(token, `/v3/users/activities?from=${start}&to=${to}&activity_zones=true`))) {
        const all = amount(x.calories), act = amount(x.active_calories), l = list(x.samples?.activity_zones?.samples), min: O = { MODERATE: 0, VIGOROUS: 0 }
        l.forEach((z, i) => { const len = (Date.parse((l[i + 1]?.timestamp ?? x.end_time) + "Z") - Date.parse(z.timestamp + "Z")) / 6e4; if (z.zone in min && len > 0 && len <= 1440) min[z.zone] += len })      // each entry says when a zone began
        set(x.start_time, { steps: amount(x.steps), act, rest: all !== undefined && act !== undefined && all > act ? all - act : undefined, ...(l.length ? { mod: Math.round(min.MODERATE), vig: Math.round(min.VIGOROUS) } : {}) })
      }
      if (to >= later(today, -29)) {                                    // nights and workouts: Polar gives the last four weeks
        for (const x of list(dig(await get(token, "/v3/users/sleep"), "nights"))) { const s = sum(x.light_sleep, x.deep_sleep, x.rem_sleep, x.unrecognized_sleep_stage); if (s) set(x.date, { sleep: s / 3600, deep: sum(x.deep_sleep) / s }) }
        for (const x of list(dig(await get(token, "/v3/users/nightly-recharge"), "recharges"))) set(x.date, { hrv: amount(x.heart_rate_variability_avg) || undefined })
        for (const x of list(await get(token, "/v3/exercises"))) if (inside(x.start_time) && x.id) {
          const type = String(x.detailed_sport_info || x.sport || "other").toLowerCase(), min = lasting(x.duration)
          acts.push({ id: await numbered("polar " + x.id), date: x.start_time.slice(0, 19), type, title: type.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()), min, hr: amount(x.heart_rate?.average) ?? 0, max: amount(x.heart_rate?.maximum) ?? 0, km: Math.round((amount(x.distance) ?? 0) / 10) / 100, cal: amount(x.calories) ?? 0 })
        }
      }
      return { days: [...days.values()], acts, weights: [] }
    },
  }
}

// ---------------------------------------------------------------- Withings
/** Withings: watches, scales and sleep mats. Every refresh gives a new lasting access, and the old one ends 8 hours later. What we keep is "user:access". https://developer.withings.com/api-reference */
const withingsAt = (e: Keys) => (e.WITHINGS_BASE ? { auth: e.WITHINGS_BASE + "/auth", api: e.WITHINGS_BASE } : { auth: "https://account.withings.com/oauth2_user/authorize2", api: "https://wbsapi.withings.net" })
const SPORT: Record<number, string> = { 1: "walking", 2: "running", 3: "hiking", 4: "skating", 5: "bmx", 6: "cycling", 7: "swimming", 8: "surfing", 9: "kitesurfing", 10: "windsurfing", 11: "bodyboard", 12: "tennis", 13: "table_tennis", 14: "squash", 15: "badminton", 16: "strength_training", 17: "fitness", 18: "elliptical", 19: "pilates", 20: "basketball", 21: "soccer", 22: "american_football", 23: "rugby", 24: "volleyball", 25: "water_polo", 26: "horse_riding", 27: "golf", 28: "yoga", 29: "dancing", 30: "boxing", 31: "fencing", 32: "wrestling", 33: "martial_arts", 34: "skiing", 35: "snowboarding", 187: "rowing", 188: "zumba", 191: "baseball", 192: "handball", 193: "hockey", 194: "ice_hockey", 195: "climbing", 196: "ice_skating", 272: "multi_sport", 306: "indoor_walking", 307: "indoor_running", 308: "indoor_cycling", 455: "stand_up_paddleboarding", 456: "padel", 490: "beach_volleyball", 491: "stair_climbing", 494: "kayaking", 495: "canoeing", 498: "trail_running", 510: "pickleball", 521: "triathlon", 523: "mountain_biking", 524: "gravel_cycling", 525: "e_bike", 530: "cross_country_skiing", 546: "crossfit", 547: "spinning", 550: "hiit", 552: "stretching", 566: "nordic_walking", 570: "jump_rope", 571: "calisthenics", 595: "indoor_rowing" }
/** Withings always answers 200 and says in "status" what happened. */
async function withingsAsk(url: string, fields: Record<string, string>, token = ""): Promise<{ status: number; body: O }> {
  const f = form(fields), r = await ask(url, token ? { ...f, headers: { ...f.headers, Authorization: "Bearer " + token } } : f), x = await json(r), status = r.status === 401 ? 401 : r.status === 200 && typeof x.status === "number" ? x.status : -1
  if (status === 601) throw new Trouble("later", "status 601")
  return { status, body: x.body && typeof x.body === "object" ? x.body : {} }
}
const REFUSED = new Set([101, 102, 200, 342, 343, 401])
async function withingsToken(e: Keys, more: Record<string, string>) {
  const { status, body } = await withingsAsk(withingsAt(e).api + "/v2/oauth2", { action: "requesttoken", client_id: e.WITHINGS_ID ?? "", client_secret: e.WITHINGS_SECRET ?? "", ...more })
  return { status, body, ok: status === 0 && typeof body.access_token === "string" && typeof body.refresh_token === "string" }
}
async function fromWithings(e: Keys, back: string, code: string) {
  const { status, body, ok } = await withingsToken(e, { grant_type: "authorization_code", code, redirect_uri: back })
  if (!ok) throw new Trouble("key", `code ${status}`)
  const key = `${body.userid}:${body.refresh_token}`, got = String(body.scope ?? "user.metrics,user.activity")
  if (!/user\.(metrics|activity)/.test(got)) { await leaveWithings(e, key); throw new Trouble("key", "scope") }
  return { key, all: got.includes("user.metrics") && got.includes("user.activity") }
}
async function leaveWithings(e: Keys, key: string) {
  const url = withingsAt(e).api, client_id = e.WITHINGS_ID ?? "", sign = (...x: string[]) => createHmac("sha256", e.WITHINGS_SECRET ?? "").update(x.join(",")).digest("hex")      // the values in the order of their names
  try {
    const timestamp = String(Math.floor(Date.now() / 1000)), nonce = String((await withingsAsk(url + "/v2/signature", { action: "getnonce", client_id, timestamp, signature: sign("getnonce", client_id, timestamp) })).body.nonce ?? "")
    if (nonce) await withingsAsk(url + "/v2/oauth2", { action: "revoke", client_id, nonce, signature: sign("revoke", client_id, nonce), userid: key.split(":")[0]! })
  } catch { /* our copy is deleted all the same */ }
}
function withings(e: Keys, pause = 600): Service {
  const url = withingsAt(e).api
  return {
    name: "Withings", span: 56,
    async token(key) {
      const [user, refresh_token] = key.split(/:(.*)/s), { status, body, ok } = await withingsToken(e, { grant_type: "refresh_token", refresh_token: refresh_token ?? "" })
      if (!ok) throw new Trouble(status > 0 && status !== 342 ? "key" : "later", `token ${status}`)
      return { text: body.access_token, until: Date.now() / 1000 + (amount(body.expires_in) ?? 10800), key: `${body.userid ?? user}:${body.refresh_token}` }
    },
    async pull(token, from, to) {
      const days = new Map<string, O>(), set = (d: unknown, o: O) => { if (typeof d === "string" && d >= from && d <= to) days.set(d, { ...days.get(d), date: d, ...Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === "number")) }) }
      const here = (tz: unknown, s: number) => { try { const w = wall(typeof tz === "string" && tz ? tz : "UTC", s * 1000); return `${w.date}T${w.time}` } catch { return new Date(s * 1000).toISOString().slice(0, 19) } }
      let asked = 0, refused = 0
      const every = async (path: string, field: string, fields: Record<string, string>): Promise<O[]> => {
        const out: O[] = []; asked++
        for (let offset = "", n = 0; n < 40; n++) {
          await wait(pause)
          const { status, body } = await withingsAsk(url + path, { ...fields, ...(offset ? { offset } : {}) }, token)
          if (REFUSED.has(status)) throw new Trouble("key", "status " + status)
          if (status === 100) break                                      // nothing recorded
          if (status === 214 || status === 277) { refused++; break }     // this kind of data was not allowed
          if (status !== 0) throw new Trouble("later", `${fields.action} ${status}`)
          out.push(...list(body[field]).map((x) => ({ ...x, timezone: x.timezone ?? body.timezone })))
          if (!body.more || body.offset === undefined) break
          offset = String(body.offset)
        }
        return out
      }
      const range = { startdateymd: from, enddateymd: to }
      for (const x of await every("/v2/measure", "activities", { action: "getactivity", ...range, data_fields: "steps,moderate,intense,calories,totalcalories" })) {
        const act = amount(x.calories), all = amount(x.totalcalories), m = amount(x.moderate), v = amount(x.intense)
        set(x.date, { steps: amount(x.steps), act, rest: all !== undefined && act !== undefined && all > act ? all - act : undefined, mod: m === undefined ? m : Math.round(m / 60), vig: v === undefined ? v : Math.round(v / 60) })
      }
      const best = new Map<string, number>()
      for (const x of await every("/v2/sleep", "series", { action: "getsummary", ...range, data_fields: "total_sleep_time,deepsleepduration,rmssd_start_avg,rmssd_end_avg" })) {
        const d = x.data ?? {}, s = amount(d.total_sleep_time), h = [amount(d.rmssd_start_avg), amount(d.rmssd_end_avg)].filter((n): n is number => !!n)
        if (!s || typeof x.date !== "string" || (best.get(x.date) ?? 0) >= s) continue      // the longest sleep of a day is the night
        best.set(x.date, s); set(x.date, { sleep: s / 3600, deep: sum(d.deepsleepduration) / s, hrv: h.length ? sum(...h) / h.length : undefined })
      }
      const acts: O[] = [], weights: O[] = []
      for (const x of await every("/v2/measure", "series", { action: "getworkouts", ...range, data_fields: "calories,manual_calories,distance,manual_distance,hr_average,hr_max" })) {
        const a = amount(x.startdate), z = amount(x.enddate), d = x.data ?? {}; if (!a || !z || z <= a || x.category === 128) continue
        const date = here(x.timezone, a), type = SPORT[x.category] ?? "other"; if (date.slice(0, 10) < from || date.slice(0, 10) > to) continue
        acts.push({ id: await numbered("withings " + (x.id ?? date)), date, type, title: type.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()), min: (z - a) / 60, hr: amount(d.hr_average) ?? 0, max: amount(d.hr_max) ?? 0, km: Math.round((amount(d.distance) || amount(d.manual_distance) || 0) / 10) / 100, cal: Math.round(amount(d.calories) || amount(d.manual_calories) || 0) })
      }
      const at = (d: string) => String(Date.parse(d + "T00:00:00Z") / 1000)
      for (const x of (await every("/measure", "measuregrps", { action: "getmeas", meastypes: "1", category: "1", startdate: at(later(from, -1)), enddate: at(later(to, 2)) })).sort((a, b) => a.date - b.date)) {
        const w = list(x.measures).find((m) => m.type === 1), v = amount(w?.value), u = amount(w?.unit); if (x.attrib === 1 || v === undefined || u === undefined || !amount(x.date)) continue      // attrib 1: the scale is not sure who stood on it
        const date = here(x.timezone, x.date).slice(0, 10); if (date >= from && date <= to) weights.push({ date, kg: v * 10 ** u })
      }
      if (refused === asked) throw new Trouble("key", "nothing allowed")
      return { days: [...days.values()], acts, weights }
    },
  }
}

// ---------------------------------------------------------------- everybody who connects with a login
/** ai: whether the service allows that its data goes to an AI. max: how many people may connect before the service wants to look at the app. */
export type Login = { group: Group; ai: boolean; ask(e: Keys, back: string, state: string, challenge: string): string; take(e: Keys, back: string, code: string, verifier: string, who: string): Promise<{ key: string; all: boolean }>; leave(e: Keys, key: string): Promise<void>; service(e: Keys): Service }
export type Group = "google" | "polar" | "withings"
const query = (url: string, o: Record<string, string>) => `${url}?${new URLSearchParams(o)}`
const viaGoogle = (b: keyof typeof FAMILY): Login => ({ group: "google", ai: true, ask: askGoogle, take: fromGoogle, leave: leaveGoogle, service: (e) => google(b, e, e.GOOGLE_BASE ? 0 : undefined) })
export const LOGINS = {
  fitbit: viaGoogle("fitbit"), galaxy: viaGoogle("galaxy"),
  polar: { group: "polar", ai: true, ask: (e, redirect_uri, state) => query(polarAt(e).auth, { response_type: "code", client_id: e.POLAR_ID!, redirect_uri, scope: "accesslink.read_all", state }), take: fromPolar, leave: leavePolar, service: (e) => polar(e, e.POLAR_BASE ? 0 : undefined) },
  withings: { group: "withings", ai: false, ask: (e, redirect_uri, state) => query(withingsAt(e).auth, { response_type: "code", client_id: e.WITHINGS_ID!, redirect_uri, scope: "user.metrics,user.activity", state }), take: fromWithings, leave: leaveWithings, service: (e) => withings(e, e.WITHINGS_BASE ? 0 : undefined) },
} satisfies Record<string, Login>
export type Brand = keyof typeof LOGINS
export const isBrand = (x: unknown): x is Brand => typeof x === "string" && Object.hasOwn(LOGINS, x)
/** One switch on the administration page for each, because each needs its own name and password from the company. */
export const GROUPS: Record<Group, { name: string; max: number; has(e: Keys): boolean }> = {
  google: { name: "Fitbit and Galaxy", max: 100, has: (e) => !!(e.GOOGLE_ID && e.GOOGLE_SECRET) },
  polar: { name: "Polar", max: Infinity, has: (e) => !!(e.POLAR_ID && e.POLAR_SECRET) },
  withings: { name: "Withings", max: 10, has: (e) => !!(e.WITHINGS_ID && e.WITHINGS_SECRET) },
}
