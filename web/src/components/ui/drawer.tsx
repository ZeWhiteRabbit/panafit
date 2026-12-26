import * as React from "react"
import { Drawer as P } from "vaul"

/** Bottom sheet for editing and details. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  return (
    <P.Root open={open} onOpenChange={(o) => !o && onClose()} repositionInputs={false}>
      <P.Portal>
        <P.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <P.Content aria-describedby={undefined} className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[88dvh] max-w-[600px] flex-col rounded-t-3xl bg-background">
          <div className="mx-auto mt-3 h-1.5 w-12 shrink-0 rounded-full bg-input/50" />
          <div className="overflow-y-auto px-5 pt-4 pb-[calc(24px+env(safe-area-inset-bottom))]">
            <P.Title className="mb-4 text-[22px] font-semibold">{title}</P.Title>
            {children}
          </div>
        </P.Content>
      </P.Portal>
    </P.Root>
  )
}
