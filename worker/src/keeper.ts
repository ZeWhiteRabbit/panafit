import { DurableObject } from "cloudflare:workers"
import { Db, now, upgrade, type Env } from "./env"

/** Remembers what a restore must not undo. It is never restored itself: who deleted their account or health data stays deleted. */
const STEPS = [["CREATE TABLE gone(id TEXT NOT NULL, what TEXT NOT NULL, at INTEGER NOT NULL)", "CREATE TABLE note(k TEXT PRIMARY KEY, v TEXT NOT NULL)"]]
export type Restore = { at: number; asked: number; people: string[] }
export type Marks = { at: number; hub: string; people: Record<string, string> }

export class Keeper extends DurableObject<Env> {
  private db: Db
  constructor(ctx: DurableObjectState, env: Env) { super(ctx, env); upgrade(ctx.storage, STEPS); this.db = new Db(ctx.storage.sql) }
  /** what: "all" or "health". Kept for 31 days, longer than any restore can reach back. */
  gone(id: string, what: "all" | "health") { this.db.run("DELETE FROM gone WHERE at<?", now() - 31 * 86400); this.db.run("INSERT INTO gone(id,what,at) VALUES(?,?,?)", id, what, now()) }
  since(at: number) { return this.db.rows<{ id: string; what: "all" | "health" }>("SELECT id,what FROM gone WHERE at>=? ORDER BY at", at) }
  put(k: "restore" | "marks", v: object | null) { if (v) this.db.run("INSERT INTO note(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", k, JSON.stringify(v)); else this.db.run("DELETE FROM note WHERE k=?", k) }
  /** As text: the Hub knows which of the two it asked for. */
  get(k: "restore" | "marks"): string { return this.db.one("SELECT v FROM note WHERE k=?", k)?.v ?? "null" }
}
