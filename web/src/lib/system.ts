import type { Letter } from "./letter"

/** The emails PanaFit sends by itself. The server sends exactly these, and the administration page lists and tests them.
 *  They hold no health data, and never say which tracker somebody connected, because an email can be read on the way or on somebody else's screen. */
const APP = "PanaFit", ACCOUNT = `You get this email because you have an account at ${APP}. It is not advertising.`, ASKED = `You get this email because somebody used your address at ${APP}.`

// ---- joining
export const pinMail = (pin: string): Letter => ({ subject: `${pin} is your ${APP} code`, body: "Type this code to confirm your email address:", code: pin, after: "It works for 30 minutes. If you did not ask for it, you can ignore this email.", why: ASKED })
export const nudgeMail = (base: string, bare: boolean): Letter => ({ subject: `Finish setting up ${APP}`, body: `You made an account, but the setup is not finished yet. It takes about three minutes, and you go on where you stopped.`, button: ["Finish the setup", `${base}/#login`], after: (bare ? "Changed your mind? Then do nothing. We delete the account a week after you made it." : "Changed your mind? You can delete the account in the setup too.") + " We remind you only this once.", why: ACCOUNT })
/** tracker: it is connected, at least one can be connected, or none is open yet. */
export const welcomeMail = (base: string, tracker: "on" | "open" | "none"): Letter => ({ subject: `Welcome to ${APP}`, body: `Your account is ready. Three things to start with:

- ${tracker === "on" ? "Your tracker is connected, so your numbers arrive by themselves. The first ones take a few minutes" : tracker === "open" ? "Connect your tracker: Settings, Your tracker. Then your numbers arrive by themselves" : "Type in your sleep and your weight for now. Your Garmin can connect as soon as Garmin has approved PanaFit, and we write to you then"}
- Look at Today in the morning. One line says whether to push, go easy or rest
- Put ${APP} on your home screen: open it in your phone's browser, then use Share or the menu

After about three weeks ${APP} knows what is usual for you, and the first patterns can appear.`, button: [`Open ${APP}`, `${base}/`], after: `${APP} is a small beta. If something is missing or broken, answer this email. That helps a lot.`, why: ACCOUNT })

/** Somebody signs up with an address that already has an account. The page says the same as always, and only the mailbox learns it. */
export const knownMail = (base: string): Letter => ({ subject: `You already have a ${APP} account`, body: "Somebody wanted to create an account with this address, but there is one already. If it was you, just log in.", button: ["Log in", `${base}/#login`], after: "Forgot your password? The login page has a link for that. If it was not you, there is nothing to do.", why: ASKED })
const LEAVE = (base: string, token: string) => `Changed your mind? Leave the list here: ${base}/#wait-off-${token}`
export const waitMail = (base: string, token: string): Letter => ({ subject: `You are on the ${APP} waiting list`, body: `The beta is full at the moment. Your address is on the waiting list, and there is nothing else to do.\n\nWe write to you as soon as a place is free. Places go out in the order in which people joined the list.`, after: LEAVE(base, token), why: `You get this email because you joined the waiting list of ${APP}.` })
export const placeMail = (base: string, token: string, off: string, days: number): Letter => ({ subject: `Your place in ${APP} is ready`, body: `A place in the beta is free, and it is yours. We keep it for ${days} days. After that it goes to the next person on the list.\n\nUse this same email address when you create your account.`, button: ["Create my account", `${base}/#place-${token}`], after: LEAVE(base, off), why: `You get this email because you joined the waiting list of ${APP}.` })

// ---- every day
export const resetMail = (code: string, base: string): Letter => ({ subject: `Your new ${APP} password`, body: "Somebody asked for a new password for your account. If it was you, open this link:", code, button: ["Choose a new password", `${base}/#reset-${code}`], after: "The link works once, for one hour. If it was not you, ignore this email. Your password stays as it is.", why: ASKED })
const NOT_YOU = "Was it not you? Choose a new password now, and then answer this email."
export const passwordMail = (base: string): Letter => ({ subject: `Your ${APP} password was changed`, body: "The password of your account was changed just now, and all other devices were signed out.\n\nIf it was you, there is nothing to do.", button: ["It was not me", `${base}/#forgot`], after: NOT_YOU, why: ACCOUNT })
export const twoMail = (base: string, on: boolean): Letter => ({ subject: on ? `Your ${APP} login now has a second step` : `The second step of your ${APP} login is off`, body: on ? "From now on, logging in also needs a code from your authenticator app.\n\nKeep your recovery codes in a safe place. You need one if you lose your phone." : "Logging in needs only your password again.\n\nIf it was you, there is nothing to do. You can switch it on again in Settings, Password and devices.", button: ["It was not me", `${base}/#forgot`], after: NOT_YOU, why: ACCOUNT })
export const trackerMail = (base: string): Letter => ({ subject: `${APP} gets no new data from your tracker`, body: "The service of your tracker no longer lets us read your data, so your numbers stand still.\n\nThat can happen after a new password there, or when the permission was taken back or has run out.", button: ["Connect again", `${base}/#tracker`], after: "What you already have in PanaFit is still there. If you took the permission back yourself, there is nothing to do.", why: ACCOUNT })
export const idleMail = (base: string, days: number): Letter => ({ subject: `Your ${APP} account will be deleted soon`, body: `You have not used ${APP} for almost two years. We do not keep health data that nobody needs, so your account and all its data will be deleted in ${days} days.`, button: ["Keep my account", `${base}/#login`], after: "To keep it, just log in once. To let it go, you do not have to do anything.", why: ACCOUNT })
export const goneMail = (): Letter => ({ subject: `Your ${APP} account was deleted`, body: "Your account and all its data were deleted.\n\nCopies that protect us against faults disappear by themselves within 30 days. This is the last email you get from us.", after: "Did you not want this? Answer this email today.", why: `You get this email because you had an account at ${APP}.` })

/** For the administration page: every one of them, with made-up codes. */
export const AUTO: { id: string; group: "Joining" | "Every day"; name: string; when: string; hello: boolean; make: (base: string) => Letter }[] = [
  { id: "pin", group: "Joining", name: "Confirm the address", when: "Somebody creates an account, or confirms the address later", hello: false, make: () => pinMail("123456") },
  { id: "known", group: "Joining", name: "There is an account already", when: "Somebody signs up with an address that has an account", hello: false, make: knownMail },
  { id: "wait", group: "Joining", name: "On the waiting list", when: "Somebody joined the waiting list", hello: false, make: (b) => waitMail(b, "0".repeat(40)) },
  { id: "place", group: "Joining", name: "A place is free", when: "To the first on the waiting list, when a place is free", hello: false, make: (b) => placeMail(b, "0".repeat(40), "0".repeat(40), 7) },
  { id: "nudge", group: "Joining", name: "Finish the setup", when: "Once, a day after signing up without finishing", hello: true, make: (b) => nudgeMail(b, true) },
  { id: "welcome", group: "Joining", name: "Welcome", when: "Once, right after the setup", hello: true, make: (b) => welcomeMail(b, "open") },
  { id: "reset", group: "Every day", name: "New password", when: "Somebody forgot the password. The link works for an hour", hello: false, make: (b) => resetMail("TEST-2345", b) },
  { id: "password", group: "Every day", name: "Password was changed", when: "After every change of a password", hello: true, make: passwordMail },
  { id: "two_on", group: "Every day", name: "Second login step on", when: "After it was switched on", hello: true, make: (b) => twoMail(b, true) },
  { id: "two_off", group: "Every day", name: "Second login step off", when: "After it was switched off, also by you", hello: true, make: (b) => twoMail(b, false) },
  { id: "tracker", group: "Every day", name: "Tracker needs a new login", when: "Once, when a tracker refuses the access", hello: true, make: trackerMail },
  { id: "idle", group: "Every day", name: "Unused account", when: "After almost two years without a visit, a month before deleting", hello: true, make: (b) => idleMail(b, 30) },
  { id: "gone", group: "Every day", name: "Account was deleted", when: "After an account was deleted, by the member or by you", hello: true, make: goneMail },
]
