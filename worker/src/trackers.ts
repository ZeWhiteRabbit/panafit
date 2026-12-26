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
