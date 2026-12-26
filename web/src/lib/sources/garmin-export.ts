import { parseCsv } from "./activity-csv"
import type { Found, Row } from "./index"

/** Reads the data export of a Garmin account on the phone. Only sleep, heart, stress, steps, weight and workouts are taken out; the file itself never leaves the device.
 *  The format is not documented. Field names follow open-source readers and still need a check against a real export. */
const WANT = /(UDSFile[^/]*|sleepData|healthStatusData|userBioMetrics[^/]*|summarizedActivities[^/]*)\.json$/i
const n = (x: unknown) => (typeof x === "number" && isFinite(x) ? x : undefined)
const median = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1]
const date = (x: any): string | undefined => { const s = typeof x === "string" ? x : x?.date; return typeof s === "string" && /^\d{4}-\d\d-\d\d/.test(s) ? s.slice(0, 10) : undefined }

async function unzip(f: File): Promise<[string, any][]> {
  const view = async (a: number, b: number) => new DataView(await f.slice(a, b).arrayBuffer())
  const from = Math.max(0, f.size - 65600), t = await view(from, f.size)
  let e = t.byteLength - 22; while (e >= 0 && t.getUint32(e, true) !== 0x06054b50) e--
  if (e < 0) throw new Error("not a zip")
  let count = t.getUint16(e + 10, true), size = t.getUint32(e + 12, true), at = t.getUint32(e + 16, true)
  if (count === 0xffff || size === 0xffffffff || at === 0xffffffff) {           // very large files use a second table
    const loc = await view(from + e - 20, from + e), big = await view(Number(loc.getBigUint64(8, true)), Number(loc.getBigUint64(8, true)) + 56)
    count = Number(big.getBigUint64(32, true)); size = Number(big.getBigUint64(40, true)); at = Number(big.getBigUint64(48, true))
  }
  const d = await view(at, at + size), out: [string, any][] = []
  for (let p = 0, i = 0; i < count && p + 46 <= d.byteLength; i++) {
    const L = (o: number) => d.getUint16(p + o, true), name = new TextDecoder().decode(new Uint8Array(d.buffer, p + 46, L(28)))
    let len = d.getUint32(p + 20, true), pos = d.getUint32(p + 42, true); const method = L(10), raw = d.getUint32(p + 24, true), end = p + 46 + L(28) + L(30) + L(32)
    for (let x = p + 46 + L(28), stop = x + L(30); x + 4 <= stop; x += 4 + d.getUint16(x + 2, true)) if (d.getUint16(x, true) === 1) {
      let y = x + 4; const next = () => { const v = Number(d.getBigUint64(y, true)); y += 8; return v }
      if (raw === 0xffffffff) next(); if (len === 0xffffffff) len = next(); if (pos === 0xffffffff) pos = next()
    }
    p = end
    if (!WANT.test(name) || (method !== 0 && method !== 8)) continue
    const h = await view(pos, pos + 30), start = pos + 30 + h.getUint16(26, true) + h.getUint16(28, true), part = f.slice(start, start + len)
    const text = await new Response(method ? part.stream().pipeThrough(new DecompressionStream("deflate-raw")) : part).text()
    try { out.push([name, JSON.parse(text)]) } catch { /* one damaged file must not stop the rest */ }
  }
  return out
}

export function convert(files: [string, any][]): Found {
  const days: Record<string, Row> = {}, raw: Row[] = [], kilos: Record<string, number> = {}, set = (d: string, o: Row) => { days[d] = { ...days[d], date: d, ...Object.fromEntries(Object.entries(o).filter(([, v]) => v != null)) } }
  for (const [name, j] of files) {
    const list: Row[] = Array.isArray(j) ? j : [j]
    if (/summarizedActivities/i.test(name)) { for (const x of list) raw.push(...(Array.isArray(x?.summarizedActivitiesExport) ? x.summarizedActivitiesExport : [x])); continue }
    if (/userBioMetrics/i.test(name)) {                                  // scale readings and typed weights, usually in grams; the last one of a day counts
      for (const x of list) {
        const in_ = x?.weight, v = n(in_) ?? n(in_?.weight) ?? n(in_?.value), d = date(x?.metaData?.calendarDate) ?? date(x?.calendarDate) ?? date(in_?.calendarDate) ?? date(in_?.timestampGMT), kg = v == null ? 0 : v > 1000 ? v / 1000 : v
        if (d && kg >= 30 && kg <= 350) kilos[d] = Math.round(kg * 10) / 10
      }
      continue
    }
    for (const x of list) {
      const d = date(x?.calendarDate); if (!d) continue
      if (/sleepData/i.test(name)) {
        const a = n(x.deepSleepSeconds) ?? 0, s = a + (n(x.lightSleepSeconds) ?? 0) + (n(x.remSleepSeconds) ?? 0), h = s / 3600
        if (h > 0.5 && h > (days[d]?.sleep ?? 0)) set(d, { sleep: +h.toFixed(3), deep: a ? +(a / s).toFixed(3) : undefined })
      } else if (/healthStatusData/i.test(name)) {
        const v = n((Array.isArray(x.metrics) ? x.metrics : []).find((m: Row) => m?.type === "HRV")?.value); if (v) set(d, { hrv: Math.round(v) })
      } else {
        const act = n(x.activeKilocalories), all = n(x.totalKilocalories), st = x.allDayStress, bb: Row[] = x.bodyBattery?.bodyBatteryStatList ?? []
        const stress = n(x.averageStressLevel) ?? n(st?.averageStressLevel) ?? n((Array.isArray(st?.aggregatorList) ? st.aggregatorList : []).find((q: Row) => q?.type === "TOTAL")?.averageStressLevel)
        const level = (k: string) => n(Array.isArray(bb) ? bb.find((q) => String(q?.bodyBatteryStatType).toUpperCase() === k)?.statsValue : undefined), steps = n(x.totalSteps), rhr = n(x.restingHeartRate)
        set(d, { steps: steps || undefined, act, rest: all && act != null && all > act ? Math.round(all - act) : n(x.bmrKilocalories), rhr: rhr && rhr > 25 ? rhr : undefined, mod: n(x.moderateIntensityMinutes), vig: n(x.vigorousIntensityMinutes), stress: stress != null && stress >= 0 ? stress : undefined, bmax: level("HIGHEST"), battery: level("MOSTRECENT") ?? level("ENDOFDAY") ?? level("LOWEST") })
      }
    }
  }
  // the units are not labelled, so they are worked out from the whole list
  const kind = (r: Row) => String(r.activityType?.typeKey ?? r.activityType ?? r.sportType ?? "other").toLowerCase()
  const ok = raw.filter((r) => r && n(r.duration) && (n(r.startTimeLocal) ?? n(r.beginTimestamp)))
  const ms = ok.length && median(ok.map((r) => r.duration)) > 20000 ? 60000 : 60
  const speed = ok.filter((r) => n(r.distance) && /run|walk|cycl|hik/.test(kind(r))).map((r) => r.distance / ((r.duration / ms) * 60)), sp = speed.length ? median(speed) : 100
  const km = [1e5, 1e3, 1].find((c) => { const v = (sp / c) * 1000; return v >= 0.5 && v <= 15 }) ?? 1e5
  const burn = ok.filter((r) => n(r.calories)).map((r) => r.calories / (r.duration / ms)), kj = burn.length && median(burn) > 16 ? 4.184 : 1
  const acts = ok.map((r) => {
    const t = new Date(n(r.startTimeLocal) ?? r.beginTimestamp), title = String(r.name ?? r.activityName ?? "").trim(), type = kind(r)
    return { id: n(r.activityId) ?? Math.round(+t / 1000), date: t.toISOString().slice(0, 19), type, title: title || type.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()), min: +(r.duration / ms).toFixed(1), hr: Math.round(n(r.avgHr) ?? 0), max: Math.round(n(r.maxHr) ?? 0), km: +((n(r.distance) ?? 0) / km).toFixed(2), cal: Math.round((n(r.calories) ?? 0) / kj) }
  }).filter((a) => a.min >= 1)
  return { days: Object.values(days).filter((d) => Object.keys(d).length > 1), acts, weights: Object.entries(kilos).map(([d, kg]) => ({ date: d, kg })) }
}

const pad = (x: number) => String(x).padStart(2, "0"), local = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
export async function read(list: File[]): Promise<Found> {
  const files: [string, any][] = [], acts: Row[] = []
  for (const f of list) {
    if (/\.zip$/i.test(f.name)) files.push(...(await unzip(f)))
    else if (/\.csv$/i.test(f.name)) acts.push(...parseCsv(await f.text()).map((a) => ({ ...a, id: Math.round(+a.date / 1000), date: local(a.date), min: +a.min.toFixed(1) })))
    else if (WANT.test(f.name)) files.push([f.name, JSON.parse(await f.text())])
  }
  const r = convert(files)
  return { days: r.days, acts: [...r.acts, ...acts], weights: r.weights }
}
