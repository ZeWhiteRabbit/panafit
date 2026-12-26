import * as React from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

const box = "w-full min-w-0 rounded-[14px] border border-input bg-card px-3.5 text-base text-foreground placeholder:text-muted-foreground"
export const Input = ({ className, ...p }: React.ComponentProps<"input">) => <input data-slot="input" className={cn(box, "min-h-12", className)} {...p} />
export const Textarea = ({ className, ...p }: React.ComponentProps<"textarea">) => <textarea data-slot="textarea" className={cn(box, "min-h-28 py-3", className)} {...p} />
/** The phone's own picker is easier to use than a custom list, so this stays a native select. */
export const NativeSelect = ({ className, ...p }: React.ComponentProps<"select">) => (
  <span className="relative block"><select data-slot="select" className={cn(box, "min-h-12 appearance-none pr-9", className)} {...p} /><ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-3.5 size-5 text-muted-foreground" /></span>
)
export const Field = ({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) => (
  <label className={cn("grid content-start gap-2 text-[15px] font-semibold [&>*]:font-normal", className)}><span className="!font-semibold">{label}</span>{children}</label>
)
