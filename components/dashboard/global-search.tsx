"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Search } from "lucide-react"

import { useGlobalSearch } from "@/hooks/use-search"
import { cn } from "@/lib/utils"

export function GlobalSearch() {
  const [query, setQuery] = useState("")
  const [isOpen, setIsOpen] = useState(false)
  const { data, isFetching } = useGlobalSearch(query)
  const containerRef = useRef<HTMLDivElement>(null)
  const router = useRouter()

  function handleSelect(href: string) {
    setIsOpen(false)
    setQuery("")
    router.push(href)
  }

  return (
    <div ref={containerRef} className="relative hidden w-full max-w-sm md:block">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-faint" />
      <input
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setIsOpen(true)
        }}
        onFocus={() => setIsOpen(true)}
        onBlur={() => setTimeout(() => setIsOpen(false), 150)}
        placeholder="Search suppliers, products, carriers, shipments, customs, invoices..."
        className="h-9 w-full rounded-full border border-border bg-secondary-blue-tint/50 pr-3 pl-9 text-sm outline-none placeholder:text-ink-faint focus:border-secondary-blue focus:bg-card focus:ring-3 focus:ring-secondary-blue/20"
      />
      {isOpen && query.trim().length >= 2 && (
        <div className="absolute top-full left-0 z-30 mt-2 w-full overflow-hidden rounded-xl border border-border bg-card shadow-lg">
          {isFetching ? (
            <p className="p-3 text-sm text-ink-faint">Searching...</p>
          ) : !data || data.results.length === 0 ? (
            <p className="p-3 text-sm text-ink-faint">No results</p>
          ) : (
            <ul className="max-h-80 overflow-y-auto py-1">
              {data.results.map((r) => (
                <li key={`${r.type}-${r.id}`}>
                  <Link
                    href={r.href}
                    onMouseDown={(e) => {
                      e.preventDefault()
                      handleSelect(r.href)
                    }}
                    className={cn("flex items-center justify-between px-3 py-2 text-sm hover:bg-muted")}
                  >
                    <span className="text-ink">{r.label}</span>
                    <span className="text-xs text-ink-faint">
                      {r.type} · {r.sublabel}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
