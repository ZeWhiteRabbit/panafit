/** Reads an activity list saved as an English CSV file. Used only in the preview. */
export function parseCsv(t: string) {
  const rows: string[][] = []; let r: string[] = [], c = "", q = false
  t = t.replace(/^\uFEFF/, "")
  for (let i = 0; i < t.length; i++) {
    const h = t[i]
    if (q) { if (h === '"') { if (t[i + 1] === '"') { c += '"'; i++ } else q = false } else c += h }
    else if (h === '"') q = true
    else if (h === ",") { r.push(c); c = "" } else if (h === "\n") { r.push(c); rows.push(r); r = []; c = "" } else if (h !== "\r") c += h
  }
  if (c || r.length) { r.push(c); rows.push(r) }
  const H = (rows.shift() ?? []).map((x) => x.trim().toLowerCase()), at = (n: string) => H.indexOf(n)
  const I = { t: at("activity type"), d: at("date"), n: at("title"), k: at("distance"), m: at("time"), c: at("calories"), h: at("avg hr"), x: at("max hr") }
  if (I.t < 0 || I.d < 0 || I.m < 0) throw 0
  const num = (v: unknown) => parseFloat(String(v ?? "").replace(/,/g, "")) || 0
  const out = rows.map((r) => {
    const type = r[I.t] || "Other", s = String(r[I.m] || "").split(":").map(num).reduce((a, b) => a * 60 + b, 0)
    let km = num(r[I.k]); if (/swim/i.test(type) && km > 50) km /= 1000
    return { date: new Date((r[I.d] || "").replace(" ", "T")), type, title: r[I.n] || type, min: s / 60, hr: num(r[I.h]), max: num(r[I.x]), cal: num(r[I.c]), km: +km.toFixed(2) }
  }).filter((a) => !isNaN(+a.date) && a.min > 0).sort((a, b) => +b.date - +a.date).slice(0, 2000)
  if (!out.length) throw 0
  return out
}
