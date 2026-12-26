import { APP, Refuse, type Env } from "./env"

/** The only emails PanaFit sends: a code that confirms an address, a link for a new password, and a warning before an unused account is deleted. No newsletters, no pictures, no tracking. */
type Mail = { subject: string; lead: string; code: string; link?: [string, string]; end: string }
export const pinMail = (pin: string): Mail => ({ subject: `${pin} is your ${APP} code`, lead: "Type this code to confirm your email address:", code: pin, end: "It works for 30 minutes. If you did not ask for it, you can ignore this email." })
export const resetMail = (code: string, base: string): Mail => ({ subject: `Your new ${APP} password`, lead: "Somebody asked for a new password for your account. If it was you, open this link:", code, link: ["Choose a new password", `${base}/#reset-${code}`], end: "The link works once, for one hour. If it was not you, ignore this email. Your password stays as it is." })
export const idleMail = (base: string, days: number): Mail => ({ subject: `Your ${APP} account will be deleted soon`, lead: `You have not used ${APP} for almost two years. We do not keep health data that nobody needs, so your account and all its data will be deleted in ${days} days.`, code: "", link: ["Keep my account", `${base}/#login`], end: "To keep it, just log in once. To let it go, you do not have to do anything." })

const html = (m: Mail) => `<!doctype html><html lang="en"><body style="margin:0;background:#f4f3fa;color:#17162b;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif"><div style="max-width:480px;margin:0 auto;padding:32px 20px"><p style="margin:0 0 20px;font-size:22px;font-weight:600;color:#5b3df5">${APP}</p><div style="background:#ffffff;border-radius:24px;padding:24px;font-size:17px;line-height:1.5"><p style="margin:0">${m.lead}</p>${m.link ? `<p style="margin:20px 0"><a href="${m.link[1]}" style="display:inline-block;background:#5b3df5;color:#ffffff;text-decoration:none;font-weight:600;border-radius:999px;padding:14px 24px">${m.link[0]}</a></p>${m.code ? `<p style="margin:0">Or type this code in the app: <b style="white-space:nowrap">${m.code}</b></p>` : ""}` : `<p style="margin:16px 0;font-size:34px;font-weight:600;letter-spacing:6px">${m.code}</p>`}<p style="margin:16px 0 0;color:#5d5a75">${m.end}</p></div></div></body></html>`
const plain = (m: Mail) => `${m.lead}\n\n${m.link ? `${m.link[1]}${m.code ? `\n\nOr type this code in the app: ${m.code}` : ""}` : m.code}\n\n${m.end}\n\n${APP}\n`

/** What went wrong, in words the owner can act on. Cloudflare says it with a code. */
export function why(e: unknown) {
  const code = String((e as { code?: string })?.code ?? "")
  return code === "E_RECIPIENT_PLAN_RESTRICTED" ? "Cloudflare sends emails to members only with the Workers Paid plan." : /SENDER|DOMAIN/.test(code) ? "Cloudflare does not let this domain send emails yet. Add it under Email Sending." : /RATE|LIMIT/.test(code) ? "Cloudflare's limit for emails is reached." : `Cloudflare did not take the email${code ? ` (${code})` : ""}.`
}
export async function deliver(env: Env, to: string, m: Mail) {
  if (!env.EMAIL) throw new Refuse(400, "Emails are not set up for this server.")
  await env.EMAIL.send({ from: { email: env.MAIL_FROM, name: APP }, to, replyTo: env.MAIL_HELP, subject: m.subject, text: plain(m), html: html(m) })
}
