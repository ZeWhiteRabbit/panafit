/** How every email of PanaFit looks. The server sends exactly this, and the administration page shows it before sending.
 *  No pictures and no tracking: the ring is drawn with borders, and all colors stand in the lines themselves, because mail apps drop everything else. */
export type Letter = { subject: string; hello?: string; body: string; code?: string; button?: [string, string]; after?: string; why: string; stop?: string; /** The words of that link. */ stopAs?: string }
const safe = (x: string) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
const LINK = /https:\/\/[^\s<>"]+[^\s<>".,;:!?)]/g, P = "margin:0 0 16px", INK = "#17162b", SOFT = "#5b5a72"
const linked = (x: string) => { let out = "", i = 0; for (const m of x.matchAll(LINK)) { out += safe(x.slice(i, m.index)) + `<a href="${safe(m[0])}" style="color:#5b3df5">${safe(m[0])}</a>`; i = m.index + m[0].length } return out + safe(x.slice(i)) }
/** Plain text in, paragraphs and lists out. An empty line starts a paragraph, and lines that start with "- " become points. */
function blocks(text: string) {
  return text.replace(/\r/g, "").trim().split(/\n\s*\n/).map((b) => {
    const out: string[] = []; let points: string[] = [], words: string[] = []
    const flush = () => { if (words.length) out.push(`<p style="${P}">${words.map(linked).join("<br>")}</p>`); if (points.length) out.push(`<ul style="margin:0 0 16px;padding-left:22px">${points.map((x) => `<li style="margin:0 0 6px">${linked(x)}</li>`).join("")}</ul>`); words = []; points = [] }
    for (const l of b.split("\n")) { const x = /^\s*[-*•]\s+(.*)$/.exec(l); if (x) { if (words.length) flush(); points.push(x[1]!) } else { if (points.length) flush(); if (l.trim()) words.push(l.trim()) } }
    flush(); return out.join("")
  }).join("")
}
export const letterHtml = (m: Letter, help: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${safe(m.subject)}</title></head><body style="margin:0;padding:0;background:#f4f4fb;color:${INK};font-family:Figtree,system-ui,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:17px;line-height:1.5"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4fb"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td style="background:#5b3df5;border-radius:28px 28px 0 0;padding:24px 28px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="width:18px;height:18px;border:6px solid #ffffff;border-top-color:#ffb627;border-right-color:#ffb627;border-radius:50%;font-size:0;line-height:0">&nbsp;</td><td style="padding-left:12px;color:#ffffff;font-size:23px;line-height:30px;font-weight:600">PanaFit</td></tr></table></td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 28px 28px;padding:28px 28px 14px;text-align:left">${m.hello ? `<p style="${P}">${safe(m.hello)}</p>` : ""}${blocks(m.body)}${m.button ? `<p style="margin:4px 0 20px"><a href="${safe(m.button[1])}" style="display:inline-block;background:#5b3df5;color:#ffffff;text-decoration:none;font-weight:600;border-radius:999px;padding:14px 26px">${safe(m.button[0])}</a></p>` : ""}${m.code ? (m.button ? `<p style="${P}">Or type this code in the app: <b style="white-space:nowrap">${safe(m.code)}</b></p>` : `<p style="margin:0 0 16px;font-size:34px;line-height:1.2;font-weight:600;letter-spacing:6px">${safe(m.code)}</p>`) : ""}${m.after ? `<p style="margin:0 0 16px;color:${SOFT}">${linked(m.after)}</p>` : ""}</td></tr>
<tr><td style="padding:20px 28px;color:${SOFT};font-size:14px;line-height:1.5;text-align:left">${safe(m.why)}${m.stop ? ` <a href="${safe(m.stop)}" style="color:#5b3df5">${safe(m.stopAs ?? "Stop these emails")}</a>` : ""}<br>Questions? Just answer this email, or write to <a href="mailto:${safe(help)}" style="color:#5b3df5">${safe(help)}</a>.<br>PanaFit by PanaLabs, Limassol, Cyprus</td></tr></table></td></tr></table></body></html>`
export const letterText = (m: Letter, help: string) => [m.hello, m.body.replace(/\r/g, "").trim(), m.button && `${m.button[0]}: ${m.button[1]}`, m.code && (m.button ? `Or type this code in the app: ${m.code}` : m.code), m.after, "--\n" + m.why + (m.stop ? `\n${m.stopAs ?? "Stop these emails"}: ${m.stop}` : "") + `\nQuestions? Just answer this email, or write to ${help}.\nPanaFit by PanaLabs, Limassol, Cyprus`].filter(Boolean).join("\n\n") + "\n"

/** What the owner writes to members. */
export const WHY = { note: "You get this email because it is about your PanaFit account. It is not advertising.", news: "You get this email because you asked for news about PanaFit." }
export const greeting = (name: string | null) => (name ? `Hi ${name.trim().split(/\s+/)[0]},` : "Hi,")
/** Checks one email of the owner. Returns what is wrong with it, or nothing. */
export function wrong(x: { subject: string; text: string; label: string; link: string }) {
  if (x.subject.trim().length < 3) return "Write a subject."
  if (x.subject.length > 120) return "The subject is too long. Keep it under 120 characters."
  if (x.text.trim().length < 10) return "Write the message."
  if (x.text.length > 5000) return "The message is too long. Keep it under 5,000 characters."
  if (!!x.label.trim() !== !!x.link.trim()) return "A button needs both a label and a link."
  if (x.label.length > 40) return "The label of the button is too long."
  if (x.link.trim() && !/^https:\/\/[^\s<>"]+$/.test(x.link.trim())) return "The link has to start with https://."
  return ""
}
