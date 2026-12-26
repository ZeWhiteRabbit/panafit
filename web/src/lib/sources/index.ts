import { read as garmin } from "./garmin-export"

/** Where health data can come from. A new source needs an entry here and a reader that returns the same shape.
 *  A reader runs on the member's own device: the file is never uploaded, only the numbers the app uses. */
export type Row = Record<string, any>
/** days: {date, steps, act, rest, rhr, hrv, stress, bbHigh, …}, acts: {id, date, type, title, min, …}, weights: {date, kg}. See docs/technical-documentation.md. */
export type Found = { days: Row[]; acts: Row[]; weights: Row[] }
export type Export = { id: string; name: string; page: string; where: string; read: (files: File[]) => Promise<Found> }
export const EXPORTS: Export[] = [
  { id: "garmin", name: "Garmin", page: "https://www.garmin.com/en-US/account/datamanagement/exportdata/", where: "Account, Data Management, Export Your Data", read: garmin },
]
/** Services that let a website connect. "next": in preparation. For members none works yet; the owner can connect their own Garmin. Apple Health and Samsung Health share data only through a phone app. */
export const SERVICES: { name: string; about: string; next?: boolean }[] = [
  { name: "Garmin", about: "Watches and bands", next: true },
  { name: "Google Health", about: "Fitbit and Pixel Watch", next: true },
  { name: "Oura", about: "Rings" },
  { name: "Polar", about: "Watches and chest straps" },
  { name: "WHOOP", about: "Bands" },
  { name: "Withings", about: "Scales and watches" },
  { name: "Suunto", about: "Watches" },
  { name: "COROS", about: "Watches" },
]
