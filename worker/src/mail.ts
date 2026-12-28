import { APP, Refuse, type Env } from "./env"
import { letterHtml, letterText, type Letter } from "../../web/src/lib/letter"

/** Sending. The emails themselves are in web/src/lib/system.ts, and what the owner writes to members is made in hub.ts. No pictures, no tracking. */
export type Mail = Letter

/** What went wrong, in words the owner can act on. Cloudflare says it with a code. */
export function why(e: unknown) {
  const code = String((e as { code?: string })?.code ?? "")
  return code === "E_RECIPIENT_PLAN_RESTRICTED" ? "Cloudflare sends emails to members only with the Workers Paid plan." : /SENDER|DOMAIN/.test(code) ? "Cloudflare does not let this domain send emails yet. Add it under Email Sending." : /RATE|LIMIT/.test(code) ? "Cloudflare's limit for emails is reached." : `Cloudflare did not take the email${code ? ` (${code})` : ""}.`
}
/** off: an address where mail apps can stop the news with one click. */
export async function deliver(env: Env, to: string, m: Mail, off = "") {
  if (!env.EMAIL) throw new Refuse(400, "Emails are not set up for this server.")
  await env.EMAIL.send({ from: { email: env.MAIL_FROM, name: APP }, to, replyTo: env.MAIL_HELP, subject: m.subject, text: letterText(m, env.MAIL_HELP), html: letterHtml(m, env.MAIL_HELP), ...(off ? { headers: { "List-Unsubscribe": `<${off}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } } : {}) })
}
