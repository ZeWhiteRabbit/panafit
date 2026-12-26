import { APP } from "./env"
import { PLAIN } from "./plain"

export const SYSTEM = `You are the training coach inside ${APP}, a private fitness app. Help only with this person's training, recovery, sleep and daily activity data. If a request is about anything else, say briefly that you can only help with training. Never give medical diagnoses, medicines, calorie or weight targets.`
const plain = new Set(PLAIN.split(" "))
const quote = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
/** As some programs write it inside JSON: "Jos\u00e9". */
const escaped = (s: string) => JSON.stringify(s).slice(1, -1).replace(/[^\x20-\x7e]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"))

/** Removes whatever would say who the person is from anything on its way to the AI: also from what they typed. */
export function anonymous(text: string, p: { name: string | null; username: string | null; email: string }) {
  text = text.replace(/[^\s@"'<>(),;:]+@[\w-]+(?:\.[\w-]+)+/g, "[email]").replace(/(?<![\d.])(?:\+|00)\d[\d ()-]{6,}\d/g, "[phone]").replace(/(?:https?:\/\/|www\.)[^\s"\\]+/g, "[link]")
  const full = (p.name ?? "").split(/\s+/).filter(Boolean).join(" "), local = p.email.split("@")[0]!
  const parts = new Set([...full.split(/[\s.-]+/), p.username ?? "", local, ...local.split(/[._+-]/)].filter((w) => w.length > 1))
  for (const w of [full, ...[...parts].sort((a, b) => b.length - a.length)]) if (w.length > 1 && !plain.has(w.toLowerCase()) && !/^\d+$/.test(w))
    for (const v of new Set([w, escaped(w)])) text = text.replace(new RegExp(`(?<![\\p{L}\\p{N}_])@?${quote(v)}(?![\\p{L}\\p{N}_])`, "giu"), "[name]")
  return text
}

export type Said = { text: string; why: string; read: number; wrote: number }
/** Reads an answer while it is being written. Returns null if it broke off. */
export async function stream(body: ReadableStream<Uint8Array>, part: (text: string) => void): Promise<Said | null> {
  const out: Said = { text: "", why: "", read: 0, wrote: 0 }, reader = body.pipeThrough(new TextDecoderStream()).getReader(); let rest = ""
  for (;;) {
    const { done, value } = await reader.read()
    rest += value ?? ""
    const lines = rest.split("\n"); rest = done ? "" : lines.pop()!
    for (const l of lines) if (l.startsWith("data:")) {
      const e = JSON.parse(l.slice(5))
      if (e.type === "content_block_delta" && e.delta.type === "text_delta") { out.text += e.delta.text; part(out.text) }
      else if (e.type === "message_start") out.read = e.message?.usage?.input_tokens ?? 0
      else if (e.type === "message_delta") { out.why = e.delta.stop_reason ?? out.why; out.wrote = e.usage?.output_tokens ?? out.wrote }
      else if (e.type === "error") return null
    }
    if (done) return out.why ? out : null
  }
}
