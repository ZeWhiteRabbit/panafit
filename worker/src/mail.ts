import { APP, Refuse, type Env } from "./env"
import { letterHtml, letterText, type Letter } from "../../web/src/lib/letter"

/** The emails PanaFit sends by itself: a code that confirms an address, a link for a new password, and a warning before an unused account is deleted. What the owner writes to members is made in hub.ts. No pictures, no tracking. */
export type Mail = Letter
const WHY = `You get this email because somebody used your address at ${APP}.`
export const pinMail = (pin: string): Mail => ({ subject: `${pin} is your ${APP} code`, body: "Type this code to confirm your email address:", code: pin, after: "It works for 30 minutes. If you did not ask for it, you can ignore this email.", why: WHY })
export const resetMail = (code: string, base: string): Mail => ({ subject: `Your new ${APP} password`, body: "Somebody asked for a new password for your account. If it was you, open this link:", code, button: ["Choose a new password", `${base}/#reset-${code}`], after: "The link works once, for one hour. If it was not you, ignore this email. Your password stays as it is.", why: WHY })
export const idleMail = (base: string, days: number): Mail => ({ subject: `Your ${APP} account will be deleted soon`, body: `You have not used ${APP} for almost two years. We do not keep health data that nobody needs, so your account and all its data will be deleted in ${days} days.`, button: ["Keep my account", `${base}/#login`], after: "To keep it, just log in once. To let it go, you do not have to do anything.", why: `You get this email because you have an account at ${APP}.` })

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
