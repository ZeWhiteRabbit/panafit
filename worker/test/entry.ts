/** The real Worker with a side door for the tests: look into a database, make it Sunday, take a picture of all data and go back to it.
 *  Cloudflare's own way back in time does not exist on a computer, so the tests use this stand-in for it. Never deployed. */
import app from "../src/index"
import type { Env } from "../src/env"
import { Hub as RealHub } from "../src/hub"
import { Keeper as RealKeeper } from "../src/keeper"
import { Member as RealMember } from "../src/member"

type Ctx = { storage: DurableObjectStorage }
const run = (c: Ctx, q: string, a: any[] = []) => c.storage.sql.exec(q, ...a).toArray()
const tables = (c: Ctx) => run(c, "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE '\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite%'").map((r) => String(r.name))
function snap(c: Ctx) { run(c, "CREATE TABLE IF NOT EXISTS _snap(j TEXT)"); run(c, "DELETE FROM _snap"); run(c, "INSERT INTO _snap VALUES(?)", [JSON.stringify(Object.fromEntries(tables(c).map((t) => [t, run(c, `SELECT * FROM "${t}"`)])))]) }
function back(c: Ctx) {
  const had = run(c, "SELECT name FROM sqlite_master WHERE name='_snap'").length ? run(c, "SELECT j FROM _snap")[0] : undefined, was = had ? (JSON.parse(String(had.j)) as Record<string, any[]>) : null, now = JSON.stringify(Object.fromEntries(tables(c).map((t) => [t, run(c, `SELECT * FROM "${t}"`)])))
  if (!was) throw new Error("no data of that moment")
  for (const [t, l] of Object.entries(was)) { run(c, `DELETE FROM "${t}"`); for (const r of l) run(c, `INSERT INTO "${t}"(${Object.keys(r).join()}) VALUES(${Object.keys(r).map(() => "?").join()})`, Object.values(r)) }
  run(c, "UPDATE _snap SET j=?", [now])
  return "mark"
}
export class Hub extends RealHub {
  sql(q: string, a: any[]) { return run(this.ctx, q, a) }
  snap() { snap(this.ctx) }
  sunday(pid: string, clock: string, first: boolean) { return this.insights(pid, first, clock) }
  tick() { return this.housekeeping() }
  protected override async rewind() { return back(this.ctx) }
}
export class Member extends RealMember {
  sql(q: string, a: any[]) { this.size(); return run(this.ctx, q, a) }
  many(l: [string, any[]][]) { this.fresh(); this.ctx.storage.transactionSync(() => l.forEach(([q, a]) => run(this.ctx, q, a))) }
  snap() { snap(this.ctx) }
  override async rewind() { return back(this.ctx) }
}
export class Keeper extends RealKeeper { sql(q: string, a: any[]) { return run(this.ctx, q, a) } }

export default {
  async fetch(req: Request, env: Env) {
    const hub = (env.HUB as unknown as DurableObjectNamespace<Hub>).getByName("hub"), member = (id: string) => (env.MEMBER as unknown as DurableObjectNamespace<Member>).getByName(id)
    if (new URL(req.url).pathname === "/__test") {
      const j: any = await req.json()
      try {
        if (j.sql) return Response.json(await (j.who === "hub" ? hub.sql(j.sql, j.args ?? []) : j.who === "keeper" ? (env.KEEPER as unknown as DurableObjectNamespace<Keeper>).getByName("keeper").sql(j.sql, j.args ?? []) : member(j.who).sql(j.sql, j.args ?? [])))
        if (j.many) { await member(j.who).many(j.many); return Response.json(true) }
        if (j.sunday) return Response.json(await hub.sunday(j.sunday, j.clock, !!j.first))
        if (j.data) return Response.json(await member(j.data).data(j.today, true))
        if (j.export) return Response.json(await member(j.export).export())
        if (j.snap) { await hub.snap(); for (const p of j.snap) await member(p).snap(); return Response.json(true) }
        if (j.tick) { await hub.tick(); return Response.json(true) }
      } catch (e) { return Response.json({ error: String(e) }, { status: 500 }) }
    }
    const h = new Headers(req.headers), ip = h.get("X-Test-IP")
    if (ip) h.set("CF-Connecting-IP", ip)
    return app.fetch(new Request(req, { headers: h }), env)
  },
}
