import * as React from "react"
import { Card, H2, KV, Quiet } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Field, Input } from "@/components/ui/field"
import { Sheet } from "@/components/ui/drawer"
import { personal } from "@/lib/account"
import { day, get, setSleep, type Day } from "@/lib/store"
import { TODAY, daysAgo, hm, key, shortDate } from "@/lib/utils"

/** What the Sleep page adds to the chart: the last night, how many were long enough, and typing one in. */
export function SleepExtra({ d, nights }: { d: Day; nights: number[] }) {
  const [open, setOpen] = React.useState(false), good = nights.filter((x) => x >= 7).length
  return (
    <>
      {d.sleep != null && <Card><H2>{daysAgo(d.date) ? `Night to ${shortDate(d.date)}` : "Last night"}</H2><div className="grid grid-cols-2 gap-3"><KV v={hm(d.sleep)} k={d.own ? "Asleep, typed in by you" : "Asleep"} />{d.deep != null && <KV v={hm(d.sleep * d.deep)} k="Deep sleep" />}</div></Card>}
      {nights.length > 0 && <Card><H2>7 hours or more on {good} of {nights.length} nights</H2><Quiet>Most adults need at least 7 hours. You can set your own sleep goal in Goals.</Quiet></Card>}
      {!personal && <Button variant={d.sleep == null || daysAgo(d.date) ? "default" : "secondary"} onClick={() => setOpen(true)}>Add or change a night</Button>}
      <Sheet open={open} onClose={() => setOpen(false)} title="How long did you sleep?">{open && <Night close={() => setOpen(false)} />}</Sheet>
    </>
  )
}
function Night({ close }: { close: () => void }) {
  const first = day(0).sleep, [v, setV] = React.useState({ d: key(TODAY), h: first ? String(Math.floor(Math.round(first * 60) / 60)) : "", m: first ? String(Math.round(first * 60) % 60) : "" }), [err, setErr] = React.useState("")
  const was = get().hist.find((x) => key(x.date) === v.d), n = (t: string) => +(t.trim().replace(",", ".") || 0), hours = n(v.h) + n(v.m) / 60      // 7.5 hours is fine too
  const on = (k: "d" | "h" | "m") => (e: React.ChangeEvent<HTMLInputElement>) => { setV({ ...v, [k]: e.target.value }); setErr("") }
  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (!v.d || v.d > key(TODAY)) return setErr("Choose today or an earlier day."); if (!(hours >= 0.5 && hours <= 20) || n(v.m) < 0 || n(v.m) > 59) return setErr("Enter between 30 minutes and 20 hours."); setSleep(v.d, hours); close() }}>
      <div className="grid grid-cols-2 gap-3.5"><Field label="Hours"><Input id="s-h" inputMode="decimal" maxLength={5} autoComplete="off" value={v.h} onChange={on("h")} /></Field><Field label="Minutes"><Input id="s-m" inputMode="numeric" maxLength={2} autoComplete="off" value={v.m} onChange={on("m")} /></Field></div>
      <Field label="The day you woke up"><Input id="s-d" type="date" max={key(TODAY)} value={v.d} onChange={on("d")} /></Field>
      <Quiet>What you type here replaces the tracker's number for that night.</Quiet>
      {err && <p role="alert">{err}</p>}<Button type="submit">Save</Button>{was?.own && <Button variant="ghost" onClick={() => { setSleep(v.d, null); close() }}>Remove what I typed</Button>}
    </form>
  )
}
