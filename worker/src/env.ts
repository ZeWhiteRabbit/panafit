import type { Hub } from "./hub"
import type { Keeper } from "./keeper"
import type { Member } from "./member"
import versions from "../../web/src/lib/versions.json"
import admins from "../../web/src/lib/admin-versions.json"

/** What the Worker gets from Cloudflare. Plain values are in wrangler.jsonc, secrets are typed in the Cloudflare dashboard. */
export interface Env {
  HUB: DurableObjectNamespace<Hub>
  MEMBER: DurableObjectNamespace<Member>
  KEEPER: DurableObjectNamespace<Keeper>
  ASSETS: Fetcher
  BASE_URL: string
  TZ: string
  MAX_PEOPLE: string
  AI_PER_PERSON_PER_DAY: string
  AI_TOTAL_PER_DAY: string
  INSIGHTS_HOUR: string
  CLAUDE_MODEL: string
  /** "eu": all databases are kept and run inside the EU. Empty only for tests on a computer, where this does not exist. */
  JURISDICTION: string
  /** Secrets: the owner's login address, a code of 8 letters and digits for the owner's first login, and optionally a key to Anthropic. */
  OWNER_EMAIL?: string
  OWNER_CODE?: string
  ANTHROPIC_API_KEY?: string
  CLAUDE_BASE?: string
  /** Only for tests: another address instead of Garmin. */
  GARMIN_BASE?: string
  /** Secrets: PanaFit's own name and password at the companies whose trackers connect with a login. docs/deployment-guide.md says where they come from. */
  GOOGLE_ID?: string
  GOOGLE_SECRET?: string
  POLAR_ID?: string
  POLAR_SECRET?: string
  WITHINGS_ID?: string
  WITHINGS_SECRET?: string
  /** Only for tests: other addresses instead of the companies. */
  GOOGLE_BASE?: string
  POLAR_BASE?: string
  WITHINGS_BASE?: string
  /** Cloudflare Email Sending. The owner switches it on, on the administration page. */
  EMAIL?: SendEmail
  MAIL_FROM: string
  MAIL_HELP: string
  INSECURE_COOKIES?: string
}
/** The app and the administration page have their own numbers. They go online together. owner: notes from before that was so. */
export type Version = { version: string; date: string; title: string; new: string[]; owner?: string[] }
export const VERSIONS = versions as Version[], VERSION = VERSIONS[0]!.version, ADMINS = admins as Version[], ADMIN = ADMINS[0]!.version
export const APP = "PanaFit", DAY = 86400
/** Change this when the privacy policy or the terms of use change: everybody is then asked to confirm it again. */
export const POLICY = "2026-12-28.1"

/** The same namespace, bound to the EU. */
export const inside = <T extends Rpc.DurableObjectBranded | undefined>(ns: DurableObjectNamespace<T>, env: Env) => (env.JURISDICTION ? ns.jurisdiction(env.JURISDICTION as DurableObjectJurisdiction) : ns)

/** An answer the person should read. */
export class Refuse extends Error { constructor(public code: number, message: string) { super(message) } }

type Sql = SqlStorage
export type Cell = string | number | null
/** Small helpers around the database of one Durable Object. */
export class Db {
  constructor(private sql: Sql) {}
  rows<T = any>(q: string, ...a: unknown[]): T[] { return this.sql.exec(q, ...a.map((x) => (x === undefined ? null : typeof x === "boolean" ? Number(x) : x)) as Cell[]).toArray() as T[] }
  one<T = any>(q: string, ...a: unknown[]): T | undefined { return this.rows<T>(q, ...a)[0] }
  /** Runs a change and says how many rows it touched. */
  run(q: string, ...a: unknown[]) { return this.rows(q + " RETURNING 1", ...a).length }
}
/** Numbered steps. Never change a step that was released: add a new one. Each happens completely or not at all. */
export function upgrade(storage: DurableObjectStorage, steps: string[][]) {
  storage.sql.exec("CREATE TABLE IF NOT EXISTS step(n INTEGER PRIMARY KEY)")
  const have = Number(storage.sql.exec("SELECT COALESCE(MAX(n),0) n FROM step").one().n)
  steps.forEach((list, i) => { if (i + 1 > have) storage.transactionSync(() => { for (const q of list) storage.sql.exec(q); storage.sql.exec("INSERT INTO step(n) VALUES(?)", i + 1) }) })
  return steps.length
}
export const now = () => Math.floor(Date.now() / 1000)

/** The clock on the wall where the project runs. Workers themselves know only UTC. */
const clocks = new Map<string, Intl.DateTimeFormat>()
export function wall(tz: string, ms = Date.now()) {
  let f = clocks.get(tz)
  if (!f) clocks.set(tz, (f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })))
  const p = Object.fromEntries(f.formatToParts(ms).map((x) => [x.type, x.value]))
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), time: `${p.hour}:${p.minute}:${p.second}` }
}
