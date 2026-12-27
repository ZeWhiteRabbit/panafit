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
/** The trackers somebody can choose, all treated alike. from: the name of the service that keeps the data. The server says which of them can connect today, see open() in worker/src/hub.ts. */
export type Service = { id: "galaxy" | "garmin" | "fitbit" | "polar" | "withings"; name: string; about: string; from: string }
export const SERVICES: Service[] = [
  { id: "galaxy", name: "Galaxy", about: "Galaxy Watch and Galaxy Ring", from: "Samsung Health" },
  { id: "garmin", name: "Garmin", about: "Watches and bands", from: "Garmin" },
  { id: "fitbit", name: "Fitbit", about: "Fitbit and Pixel Watch", from: "Fitbit" },
  { id: "polar", name: "Polar", about: "Watches and heart rate sensors", from: "Polar" },
  { id: "withings", name: "Withings", about: "Watches, scales and sleep mats", from: "Withings" },
]
export const trackerName = (id?: string) => SERVICES.find((x) => x.id === id)?.name ?? "Your tracker"
