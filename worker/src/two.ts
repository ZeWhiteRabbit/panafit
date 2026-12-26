import { createHmac, randomBytes, timingSafeEqual } from "node:crypto"
import { APP } from "./env"

/** The second step of the login: six digits from an authenticator app, as in RFC 6238 (SHA-1, 30 seconds), which every such app understands. */
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
export function fresh32() { let bits = "", out = ""; for (const b of randomBytes(20)) bits += b.toString(2).padStart(8, "0"); for (let i = 0; i < 160; i += 5) out += ABC[parseInt(bits.slice(i, i + 5), 2)]; return out }
function key(s: string) { let bits = ""; for (const c of s) bits += ABC.indexOf(c).toString(2).padStart(5, "0"); return Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2))) }
export function code32(secret: string, step: number) {
  const n = Buffer.alloc(8); n.writeBigUInt64BE(BigInt(step))
  const h = createHmac("sha1", key(secret)).update(n).digest(), at = h[19]! & 15
  return String((h.readUInt32BE(at) & 0x7fffffff) % 1e6).padStart(6, "0")
}
/** Which half minute this code belongs to: now, or one before or after, because clocks differ a little. 0: none of them. */
export function steps32(secret: string, typed: string, t: number) {
  const n = Math.floor(t / 30), x = Buffer.from(typed)
  for (const s of [n, n - 1, n + 1]) { const c = Buffer.from(code32(secret, s)); if (c.length === x.length && timingSafeEqual(c, x)) return s }
  return 0
}
/** Opens the authenticator app on a phone with everything filled in. */
export const link32 = (secret: string, email: string) => `otpauth://totp/${APP}:${encodeURIComponent(email)}?secret=${secret}&issuer=${APP}`
