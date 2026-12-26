import * as React from "react"
import { Check, Plus } from "lucide-react"
import { ToggleGroup as P } from "radix-ui"
import { SportIcon } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/field"
import { Sheet } from "@/components/ui/drawer"
import { MultiChoice } from "@/components/ui/toggle-group"
import { GROUPS, POPULAR, SPORTS, about } from "@/lib/sports"

/** Big friendly buttons: a picture and a name. */
function Tiles({ options, value, onChange }: { options: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return <P.Root type="multiple" value={value} onValueChange={(v) => onChange(options.filter((o) => v.includes(o)))} aria-label="Sports" className="grid grid-cols-4 gap-2 max-[359px]:grid-cols-3">{options.map((o) => <P.Item key={o} value={o} className="relative grid min-h-23 content-center justify-items-center gap-1.5 rounded-2xl border-2 border-transparent bg-[var(--tile,var(--card))] px-1 py-2 transition-colors data-[state=on]:border-link data-[state=on]:bg-secondary"><SportIcon sport={o} small /><span className="text-center text-[13px] leading-tight font-medium">{o}</span>{value.includes(o) && <span aria-hidden className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-primary text-white"><Check className="size-3.5" strokeWidth={3} /></span>}</P.Item>)}</P.Root>
}
/** The usual sports as tiles, and all the others one tap away. */
export function SportPicker({ value, onChange, empty }: { value: string[]; onChange: (v: string[]) => void; empty?: boolean }) {
  const [open, setOpen] = React.useState(false), [q, setQ] = React.useState(""), shown = [...POPULAR, ...SPORTS.filter((s) => value.includes(s) && !POPULAR.includes(s))]
  // each row of chips only knows its own sports, so keep the rest
  const set = (mine: readonly string[]) => (v: string[]) => { const next = [...value.filter((s) => !mine.includes(s)), ...v]; if (next.length || empty) onChange(SPORTS.filter((s) => next.includes(s))) }
  const find = q.trim().toLowerCase(), hit = (n: string) => !find || `${n} ${about(n)?.also ?? ""} ${about(n)?.group ?? ""}`.toLowerCase().includes(find)
  const groups = GROUPS.map((g) => [g, SPORTS.filter((n) => about(n)!.group === g && hit(n))] as const).filter(([, l]) => l.length)
  return (
    <div className="grid gap-3">
      <Tiles options={shown} value={value} onChange={set(shown)} />
      <Button type="button" variant="ghost" size="sm" className="-ml-3 w-fit" onClick={() => { setQ(""); setOpen(true) }}><Plus aria-hidden className="size-4.5" />More sports</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="All sports">
        {open && <div className="grid gap-5">
          <Input id="find-sport" type="search" aria-label="Find a sport" placeholder="Find a sport, for example treadmill" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} />
          {groups.map(([g, list]) => { const also = list.filter((n) => about(n)?.also && (find || list.length < 14)).map((n) => `${n}: ${about(n)!.also}`); return <section key={g} className="grid gap-2.5"><h3 className="text-[15px] font-semibold">{g}</h3><MultiChoice empty label={g} options={list} value={value} onChange={set(list)} />{also.length > 0 && <p className="text-sm text-muted-foreground">{also.join(". ")}.</p>}</section> })}
          {!groups.length && <p role="status">No sport with that name. Other workouts from your tracker still count.</p>}
          <div className="sticky -bottom-6 -mx-5 -mb-6 bg-background px-5 pt-3 pb-6"><Button type="button" className="w-full" onClick={() => setOpen(false)}>Done{value.length ? `, ${value.length} picked` : ""}</Button></div>
        </div>}
      </Sheet>
    </div>
  )
}
