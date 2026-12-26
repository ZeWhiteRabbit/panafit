import * as React from "react"
import versions from "./versions.json"
import { demo, personal, setMe, who } from "./account"
import { get, save } from "./store"

/** The versions of the app. The same file goes to the server, so both always agree on the number. The administration page has its own list, admin-versions.json. */
export type Version = { version: string; date: string; title: string; new: string[] }
export const VERSIONS = versions as Version[], VERSION = VERSIONS[0].version
export { SOURCE } from "./links"
let server = ""
const subs = new Set<() => void>()
/** What the server said when it was last asked: is it newer than the app in this window, and is there a message for everybody? */
export function heard(version?: string, notice?: string) {
  const m = who(); if (m && notice != null && notice !== (m.notice ?? "")) setMe({ ...m, notice })
  if (version && version !== server) { server = version; subs.forEach((f) => f()) }
}
export const useStale = () => React.useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => !demo && !personal && server !== "" && server !== VERSION)
/** Versions since this person last looked that say something to members. */
const since = () => { if (personal || !get().news || get().news === VERSION) return []; const i = VERSIONS.findIndex((v) => v.version === get().news); return VERSIONS.slice(0, i < 0 ? 1 : i).filter((v) => v.new.length) }
export const unread = () => since().length > 0
export const readNews = () => { if (!personal && get().news !== VERSION) save("news", VERSION) }
/** For the note after an update. */
export const fresh = () => {
  if (demo) { try { return navigator.webdriver || localStorage.getItem("fit.note") === VERSION ? [] : VERSIONS.slice(0, 1) } catch { return [] } }
  return since()
}
export const readNote = () => { if (demo) { try { localStorage.setItem("fit.note", VERSION) } catch { /* private window */ } } else readNews() }
