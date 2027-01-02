"use client"

import { Download } from "lucide-react"
import { Button } from "@/components/ui/button"

export const todayIso = () => new Date().toISOString().slice(0, 10)
export const yearStartIso = () => `${new Date().getFullYear()}-01-01`

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5" role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded px-3 py-1.5 text-sm font-medium transition-colors ${value === o.value ? "bg-background text-ink shadow-sm" : "text-ink-muted hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function DateField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label htmlFor={id} className="flex items-center gap-2 text-sm text-ink-muted">
      {label}
      <input id={id} type="date" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} className="h-9 rounded-md border border-border bg-background px-2 text-sm text-ink" />
    </label>
  )
}

export function CsvButton({ href }: { href: string }) {
  return (
    <Button size="sm" variant="outline" render={<a href={href} />} nativeButton={false}>
      <Download className="size-4" /> CSV
    </Button>
  )
}

export function MissingRatesNotice({ currencies }: { currencies: string[] }) {
  if (currencies.length === 0) return null
  return (
    <p className="rounded-md border border-amber/40 bg-amber/10 px-3 py-2 text-sm text-ink">
      No exchange rate is stored for {currencies.join(", ")}, so those documents were counted at 1:1. Add rates in Settings for accurate figures.
    </p>
  )
}
