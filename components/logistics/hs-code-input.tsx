"use client"

import { useState, forwardRef } from "react"
import { Loader2 } from "lucide-react"

import { Input } from "@/components/ui/input"
import { useHsCodeLookup, type HsCodeLookupResult } from "@/hooks/use-hs-codes"

interface HsCodeInputProps extends Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "onBlur"> {
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  /** Called with the full USITC result (description, duty rate) when the user picks a search result, in addition to onChange(result.htsno) — lets a caller also autofill a description/duty field. */
  onPick?: (result: HsCodeLookupResult) => void
}

/**
 * A plain text input for an hsCode field, augmented with a live search
 * dropdown against the real USITC Harmonized Tariff Schedule (see
 * lib/hs-code-lookup.ts) — the single shared implementation so every hsCode
 * field in the app (Product, Customs Declaration lines, Shipment cargo
 * lines, the HS Code library) gets the same search, not just one page.
 * Typing digits still works as plain manual entry; the dropdown is purely
 * an assist, never required.
 */
export const HsCodeInput = forwardRef<HTMLInputElement, HsCodeInputProps>(function HsCodeInput(
  { value, onChange, onBlur, onPick, placeholder, ...rest },
  ref
) {
  const [focused, setFocused] = useState(false)
  const { data, isFetching } = useHsCodeLookup(value)
  const showResults = focused && value.trim().length >= 2

  function handlePick(result: HsCodeLookupResult) {
    onChange(result.htsno)
    onPick?.(result)
    setFocused(false)
  }

  return (
    <div className="relative">
      <Input
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setTimeout(() => setFocused(false), 150)
          onBlur?.()
        }}
        placeholder={placeholder ?? 'HS code, or type a product name to search (e.g. "steel pipe")'}
        {...rest}
      />
      {isFetching && <Loader2 className="absolute right-2 top-1/2 size-4 -translate-y-1/2 animate-spin text-ink-faint" />}

      {showResults && (
        <div className="absolute top-full right-0 left-0 z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-border bg-card shadow-2xl">
          {isFetching ? (
            <p className="p-3 text-sm text-ink-faint">Searching the live U.S. tariff schedule...</p>
          ) : !data || data.results.length === 0 ? (
            <p className="p-3 text-sm text-ink-faint">No matches — type the code directly if you already know it.</p>
          ) : (
            data.results.map((r, i) => (
              <button
                key={`${r.htsno}-${i}`}
                type="button"
                className="block w-full border-b border-border px-3 py-2 text-left text-sm last:border-0 hover:bg-muted"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handlePick(r)}
              >
                <span className="font-medium text-ink">{r.htsno}</span>
                <p className="text-xs text-ink-muted">{r.description}</p>
                {r.generalRate && <p className="text-xs text-ink-faint">U.S. general duty rate: {r.generalRate}</p>}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
})
