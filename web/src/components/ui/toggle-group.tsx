import * as React from "react"
import { ToggleGroup as P } from "radix-ui"
import { cn } from "@/lib/utils"

const item = "min-h-11 rounded-full border border-input/60 bg-card px-4 text-[15px] font-medium transition-colors data-[state=on]:border-link data-[state=on]:bg-secondary data-[state=on]:text-secondary-foreground"
export function Choice({ value, onChange, options, label, className }: { value: string; onChange: (v: string) => void; options: [string, string][]; label: string; className?: string }) {
  return <P.Root type="single" value={value} onValueChange={(v) => v && onChange(v)} aria-label={label} className={cn("flex flex-wrap gap-2.5", className)}>{options.map(([k, t]) => <P.Item key={k} value={k} className={item}>{t}</P.Item>)}</P.Root>
}
export function MultiChoice({ value, onChange, options, label, empty }: { empty?: boolean; value: string[]; onChange: (v: string[]) => void; options: readonly string[]; label: string }) {
  return <P.Root type="multiple" value={value} onValueChange={(v) => (v.length || empty) && onChange(options.filter((o) => v.includes(o)))} aria-label={label} className="flex flex-wrap gap-2.5">{options.map((o) => <P.Item key={o} value={o} className={item}>{o}</P.Item>)}</P.Root>
}
