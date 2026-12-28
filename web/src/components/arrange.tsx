import * as React from "react"
import { ChevronDown, ChevronUp, GripVertical, X, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export type Item = { id: string; name: string; sub?: string; icon: LucideIcon; color: string; dark?: boolean }
export const Dot = ({ icon: I, color, dark, size = 40 }: { icon: LucideIcon; color: string; dark?: boolean; size?: number }) => <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-full", dark ? "text-[#2e1c00]" : "text-white")} style={{ background: color, width: size, height: size }}><I size={size * 0.5} strokeWidth={2} /></span>
export const Switch = ({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) => <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => set(!on)} className="grid min-h-11 min-w-13 shrink-0 place-items-center"><span className={cn("flex h-7.5 w-12.5 items-center rounded-full px-[3px] transition-colors", on ? "bg-primary" : "bg-input/60")}><span className={cn("size-6 rounded-full bg-white transition-transform", on && "translate-x-5")} /></span></button>

/** A list to put in order: drag the handle, use the arrows, or press the arrow keys on the handle. While dragging, only the look moves; the list itself changes on release. */
export function Arrange({ items, onOrder, on, onSwitch, onOpen, onRemove }: { items: Item[]; onOrder: (ids: string[]) => void; on?: (id: string) => boolean; onSwitch?: (id: string, on: boolean) => void; onOpen?: (id: string) => void; onRemove?: (id: string) => void }) {
  const ids = items.map((x) => x.id), [drag, setDrag] = React.useState<{ id: string; view: string[] } | null>(null), [said, setSaid] = React.useState(""), box = React.useRef<HTMLUListElement>(null), view = drag?.view ?? ids
  const name = (id: string) => items.find((x) => x.id === id)!.name
  const step = (id: string, by: number) => { const i = ids.indexOf(id), j = i + by; if (j < 0 || j >= ids.length) return; const n = [...ids]; n.splice(i, 1); n.splice(j, 0, id); onOrder(n); setSaid(`${name(id)} is now number ${j + 1} of ${n.length}`) }
  const start = (id: string) => (e: React.PointerEvent) => {
    if (e.button) return
    e.preventDefault(); let now = [...ids]; setDrag({ id, view: now })
    const move = (ev: PointerEvent) => {
      const rows = [...(box.current?.children ?? [])] as HTMLElement[], at = now.filter((x) => { const r = rows.find((q) => q.dataset.id === x)!.getBoundingClientRect(); return x !== id && ev.clientY > r.top + r.height / 2 }).length
      const n = now.filter((x) => x !== id); n.splice(at, 0, id); if (n.join() !== now.join()) { now = n; setDrag({ id, view: n }) }
      if (ev.clientY > innerHeight - 110) scrollBy(0, 10); else if (ev.clientY < 90) scrollBy(0, -10)
    }
    const end = (ev: PointerEvent) => { removeEventListener("pointermove", move); removeEventListener("pointerup", end); removeEventListener("pointercancel", end); setDrag(null); if (ev.type === "pointerup" && now.join() !== ids.join()) { onOrder(now); setSaid(`${name(id)} is now number ${now.indexOf(id) + 1} of ${now.length}`) } }
    addEventListener("pointermove", move); addEventListener("pointerup", end); addEventListener("pointercancel", end)
  }
  const arrow = "grid min-h-11 w-8 place-items-center rounded-xl text-muted-foreground disabled:opacity-25"
  return (
    <>
      <ul ref={box} className="grid gap-2">{items.map((x, i) => { const live = on ? on(x.id) : true, text = <><span className="max-[359px]:hidden"><Dot icon={x.icon} color={x.color} dark={x.dark} size={36} /></span><span className="min-w-0 grow text-left"><span className="block leading-tight font-semibold break-words">{x.name}</span>{x.sub && <span className="block text-sm leading-snug text-muted-foreground">{x.sub}</span>}</span></>, c = cn("flex min-w-0 grow items-center gap-2.5", !live && "text-muted-foreground [&>span:first-child]:opacity-50")
        return <li key={x.id} data-id={x.id} style={{ order: view.indexOf(x.id) }} className={cn("flex min-h-15 items-center gap-1 rounded-2xl border-2 bg-card py-1 pr-2", drag?.id === x.id ? "relative z-10 border-link" : "border-transparent")}>
          <button type="button" aria-label={`Move ${x.name}`} onPointerDown={start(x.id)} onKeyDown={(e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); step(x.id, e.key === "ArrowUp" ? -1 : 1) } }} className="grid min-h-13 w-9 shrink-0 cursor-grab touch-none place-items-center text-muted-foreground"><GripVertical aria-hidden size={20} /></button>
          {onOpen ? <button type="button" className={cn(c, "min-h-11")} aria-label={`Change ${x.name}`} onClick={() => onOpen(x.id)}>{text}</button> : <div className={c}>{text}</div>}
          <button type="button" className={arrow} aria-label={`Move ${x.name} up`} disabled={!i} onClick={() => step(x.id, -1)}><ChevronUp size={20} /></button><button type="button" className={arrow} aria-label={`Move ${x.name} down`} disabled={i === items.length - 1} onClick={() => step(x.id, 1)}><ChevronDown size={20} /></button>
          {onSwitch && <Switch on={live} set={(v) => onSwitch(x.id, v)} label={`Show ${x.name}`} />}{onRemove && <button type="button" className={cn(arrow, "w-10 text-heart")} aria-label={`Remove ${x.name}`} onClick={() => onRemove(x.id)}><X size={20} /></button>}
        </li> })}</ul>
      <p role="status" className="sr-only">{said}</p>
    </>
  )
}
