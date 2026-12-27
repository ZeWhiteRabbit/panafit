import * as React from "react"
import { ChevronLeft, type LucideIcon } from "lucide-react"
import { useMe } from "@/lib/account"
import { useStore } from "@/lib/store"
import { Tip } from "@/components/ui/tip"
import { clamp, cn } from "@/lib/utils"

/** Purple is the app itself, amber is movement, violet is recovery, teal is the body. */
export type Tone = "app" | "move" | "rest" | "body"
export const TONE: Record<Tone, { background: string; color: string; ring: string }> = {
  app: { background: "var(--app-head)", color: "#fff", ring: "#ffb627" }, move: { background: "var(--move-head)", color: "var(--move-ink)", ring: "var(--move-ring)" },
  rest: { background: "var(--rest-head)", color: "#fff", ring: "#ffb627" }, body: { background: "var(--body-head)", color: "#fff", ring: "#ffb627" },
}
/** One name, one value and one ring. Everything else belongs on the page below. */
export type Head = { tone: Tone; name?: string; href?: string; tip?: string; value?: string; line?: string; part?: number | null; text?: string; icon?: React.ComponentType<any>; say?: { text: string; why: string; tip: string }; /** Nothing here comes from a tracker. */ own?: boolean }

/** A ring that is closed as far as the value is. Without a goal it stays an empty frame for the picture. */
export function HeadRing({ part, text, icon: I, color, card }: { part?: number | null; text?: string; icon?: React.ComponentType<any>; color: string; card?: boolean }) {
  const C = 2 * Math.PI * 44, on = part != null && part > 0.004
  return (
    <div className={cn("relative shrink-0", card ? "size-23 max-[359px]:size-18" : "size-26 max-[389px]:size-22 max-[339px]:size-18")}><svg viewBox="0 0 104 104" className="size-full" aria-hidden><circle cx="52" cy="52" r="44" fill="none" stroke="currentColor" strokeOpacity=".22" strokeWidth="12" />{on && <circle cx="52" cy="52" r="44" fill="none" stroke={color} strokeWidth="12" strokeLinecap="round" strokeDasharray={`${clamp(part!, 0, 1) * C} ${C}`} transform="rotate(-90 52 52)" className="draw" />}</svg>
      {text ? <span className={cn("absolute inset-0 grid place-items-center leading-none font-semibold", card ? "text-[32px] text-foreground max-[359px]:text-[25px]" : "text-[36px] max-[389px]:text-[30px] max-[339px]:text-[25px]")}>{text}</span> : I ? <span className="absolute inset-0 grid place-items-center [&_svg]:size-9 max-[339px]:[&_svg]:size-7"><I aria-hidden size={36} strokeWidth={1.9} /></span> : null}</div>
  )
}
/** The bar of the browser takes the color of the header. */
export function useBar(ref: React.RefObject<HTMLElement | null>, on: unknown) {
  React.useLayoutEffect(() => {
    const m = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')], was = m.map((x) => x.content); if (!ref.current) return
    const c = getComputedStyle(ref.current).backgroundColor; m.forEach((x) => (x.content = c))
    return () => m.forEach((x, i) => (x.content = was[i]))
  }, [on])
}
/** Services like Garmin ask that their name stands right below the title wherever their data, or something made from it, is shown. */
export function From({ className }: { className?: string }) {
  const { from } = useStore()
  return from.length ? <span className={cn("block text-[14px] leading-snug", className)}>With data from {from.join(", ").replace(/, ([^,]*)$/, " and $1")}</span> : null
}
export const Note = React.createContext("")                                 // what the server has to say, on top of every page

export function Top({ title, tip, back, head: h }: { title: string; tip?: string; back?: [string, string]; head: Head }) {
  const m = useMe(), t = TONE[h.tone], ref = React.useRef<HTMLElement>(null), Name = back ? "h1" : "p", size = (h.value?.length ?? 0) > 11 ? "text-[31px] max-[389px]:text-[26px]" : "text-[38px] max-[389px]:text-[32px]"
  useBar(ref, h.tone)
  return (
    <header ref={ref} className="-mx-4 -mt-[calc(20px+env(safe-area-inset-top))] px-5 pt-[calc(12px+env(safe-area-inset-top))] pb-13.5 [&_:focus-visible]:outline-current" style={{ background: t.background, color: t.color }}>
      <div className="flex min-h-11 items-center justify-between gap-3 text-base font-semibold">
        {back ? <a href={"#" + back[0]} className="-ml-1.5 flex min-h-11 items-center gap-0.5 pr-3"><ChevronLeft aria-hidden className="size-5" />{back[1]}</a> : <h1 className={cn("flex min-w-0 items-center gap-1.5 wrap-anywhere", !h.name && !h.say && "text-[26px]")}>{title}{tip && <Tip id={tip} />}</h1>}
        {!back && m && <a href="#profile" aria-label="Settings" className="grid size-10 shrink-0 place-items-center rounded-full text-lg" style={{ background: t.color, color: t.background }}>{m.name?.[0]?.toUpperCase()}</a>}
      </div>
      {h.say && <div className="mt-1"><p className="text-[32px] leading-[1.1] font-semibold max-[389px]:text-[29px] max-[339px]:text-[26px]">{h.say.text}</p><p className="mt-2 flex items-center gap-1.5 text-base leading-snug">{h.say.why}<Tip id={h.say.tip} /></p></div>}
      {h.name && <div className={cn("relative flex items-center justify-between gap-4", !back && "mt-1.5")}>
        <div className="min-w-0"><Name className="flex items-center gap-2 text-[22px] leading-snug font-semibold max-[339px]:text-[19px]"><span className="line-clamp-2 min-w-0 wrap-anywhere">{h.href ? <a href={"#" + h.href} className="after:absolute after:inset-0">{h.name}</a> : h.name}</span>{h.tip && <Tip id={h.tip} />}</Name>
          {h.value && <p className={cn("mt-1 leading-none font-semibold", size)}>{h.value}</p>}{h.line && <p className="mt-2 text-[15px] leading-snug">{h.line}</p>}</div>
        <HeadRing part={h.part} text={h.text} icon={h.icon} color={t.ring} />
      </div>}
      {!h.own && <From className="mt-2.5" />}
    </header>
  )
}
