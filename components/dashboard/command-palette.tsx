"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"

import { NAV_GROUPS } from "@/components/dashboard/sidebar-nav"
import { useGlobalSearch } from "@/hooks/use-search"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"

/** Ctrl/Cmd+K global command palette — quick-nav to every module plus live results from the same search endpoint GlobalSearch uses. */
export function CommandPalette() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const router = useRouter()
  const { data, isFetching } = useGlobalSearch(query)

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((v) => !v)
      }
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [])

  function go(href: string) {
    setOpen(false)
    setQuery("")
    router.push(href)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-xl overflow-hidden p-0" showCloseButton={false}>
        <Command shouldFilter={!query || query.trim().length < 2} className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-ink-faint [&_[cmdk-group]]:px-2 [&_[cmdk-item]]:px-2 [&_[cmdk-item]]:py-2.5">
          <CommandInput value={query} onValueChange={setQuery} placeholder="Jump to a module, or search suppliers, POs, shipments, customs, invoices..." />
          <CommandList>
            <CommandEmpty>{isFetching ? "Searching..." : "No results"}</CommandEmpty>

            {query.trim().length >= 2 && data && data.results.length > 0 && (
              <CommandGroup heading="Search results">
                {data.results.map((r) => (
                  <CommandItem key={`${r.type}-${r.id}`} value={`${r.type}-${r.id}-${r.label}`} onSelect={() => go(r.href)}>
                    <span className="min-w-0 flex-1 truncate">{r.label}</span>
                    <span className="shrink-0 text-xs text-ink-faint">
                      {r.type} · {r.sublabel}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {NAV_GROUPS.map((group) => (
              <CommandGroup key={group.label} heading={group.label}>
                {group.modules.map((mod) => (
                  <CommandItem key={mod.href} value={mod.label} onSelect={() => go(mod.href)}>
                    <mod.icon className="size-4" />
                    {mod.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
