import { ADMIN, VERSION, inside, type Env } from "./env"
export { Hub } from "./hub"
export { Keeper } from "./keeper"
export { Member } from "./member"

/** The pages themselves are static files. Only /api and /health come here, and /api goes straight to the front desk. */
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const path = new URL(req.url).pathname
    if (path === "/health") return Response.json({ ok: true, version: VERSION, admin: ADMIN }, { headers: { "Cache-Control": "no-store" } })
    if (path.startsWith("/api/")) return inside(env.HUB, env).getByName("hub").fetch(req)
    return env.ASSETS.fetch(req)                                    // no such page: the one that says so
  },
} satisfies ExportedHandler<Env>
