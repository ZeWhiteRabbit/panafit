import { Popover as P } from "radix-ui"
import { Info, X } from "lucide-react"
import { TIPS } from "@/lib/tips"
import { cn } from "@/lib/utils"

/** A small "i" that explains one word. It opens with a tap, because phones have no mouse to hover with. */
export function Tip({ id, className }: { id: string; className?: string }) {
  const [title, text] = TIPS[id]
  return (
    <P.Root>
      <P.Trigger type="button" aria-label={`What is ${title}?`} data-tip={id} className={cn("relative z-10 -m-3 inline-grid size-11 shrink-0 place-items-center rounded-full align-middle opacity-65 data-[state=open]:opacity-100", className)}><Info aria-hidden size={18} strokeWidth={2} /></P.Trigger>
      <P.Portal>
        <P.Content role="dialog" aria-label={title} sideOffset={-4} collisionPadding={12} onOpenAutoFocus={(e) => e.preventDefault()} className="z-60 w-[min(300px,calc(100vw-32px))] rounded-2xl bg-foreground py-3.5 pr-2.5 pl-4 text-left text-background shadow-lg">
          <div className="flex items-start justify-between gap-2"><p className="text-base leading-snug font-semibold">{title}</p><P.Close aria-label="Close" className="-mt-2.5 -mb-2 grid size-10 shrink-0 place-items-center rounded-full"><X aria-hidden size={17} /></P.Close></div>
          <p className="mt-1 pr-2 text-[15px] leading-snug">{text}</p>
          <P.Arrow width={16} height={8} className="fill-foreground" />
        </P.Content>
      </P.Portal>
    </P.Root>
  )
}
