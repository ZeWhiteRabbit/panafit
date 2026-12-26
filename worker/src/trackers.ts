/** Services that keep somebody's health data, and how PanaFit reads them. Every reader returns the same shape, so the rest of the app does not know where a number came from. */
type O = Record<string, any>
export type Found = { days: O[]; acts: O[]; weights: O[] }
/** key: the service refuses the access, so the person has to do something. later: a pause helps. */
export class Trouble extends Error { constructor(public kind: "key" | "later", why: string) { super(why) } }
export type Token = { text: string; until: number }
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
export const BRANDS = { fitbit: { name: "Fitbit", all: "google-wearables", typed: "google-sources" }, galaxy: { name: "Samsung Health", all: "all-sources", typed: "all-sources" } } as const
export type Brand = keyof typeof BRANDS
export const isBrand = (x: unknown): x is Brand => typeof x === "string" && Object.hasOwn(BRANDS, x)
export type Keys = { GOOGLE_ID?: string; GOOGLE_SECRET?: string; GOOGLE_BASE?: string }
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
export function askGoogle(e: Keys, back: string, state: string, challenge: string) {
  return `${where(e).auth}?${new URLSearchParams({ client_id: e.GOOGLE_ID!, redirect_uri: back, response_type: "code", scope: SCOPES.join(" "), access_type: "offline", prompt: "consent", state, code_challenge: challenge, code_challenge_method: "S256" })}`
}
/** Turns the code that comes back into a lasting access. all: whether every kind of data was allowed. */
export async function fromGoogle(e: Keys, back: string, code: string, verifier: string): Promise<{ key: string; all: boolean }> {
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
export async function leaveGoogle(e: Keys, key: string) { try { await (await ask(where(e).revoke, form({ token: key }))).body?.cancel() } catch { /* nothing more to do */ } }

export function google(brand: Brand, e: Keys, pause = 120): Service {
  const { name, all, typed } = BRANDS[brand], api = where(e).api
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
