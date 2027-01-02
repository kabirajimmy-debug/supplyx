"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronDown } from "lucide-react"

import { NAV_GROUPS, type NavModule } from "@/components/dashboard/sidebar-nav"
import { cn } from "@/lib/utils"

function hrefPath(href: string) {
  return href.split("#")[0]
}

function isModuleActive(mod: NavModule, pathname: string) {
  if (mod.href.includes("#")) return false
  if (mod.exact) return pathname === mod.href
  return pathname.startsWith(mod.href) || (mod.items ?? []).some((i) => pathname.startsWith(hrefPath(i.href)))
}

/**
 * Mobile navigation: the same grouped tree as the desktop sidebar, in a
 * scrollable list so every module is reachable on short screens. Modules
 * with sub-pages expand in place.
 */
export function MobileNav({ entitledModules, onNavigate }: { entitledModules: string[] | null; onNavigate: () => void }) {
  const pathname = usePathname()
  const entitledSet = entitledModules ? new Set(entitledModules) : null
  const isVisible = (mod: NavModule) => !entitledSet || !mod.moduleKey || entitledSet.has(mod.moduleKey)
  const [expanded, setExpanded] = useState<string | null>(() => {
    for (const g of NAV_GROUPS) for (const m of g.modules) if (m.items?.length && isModuleActive(m, pathname)) return m.href
    return null
  })

  return (
    <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-[max(1rem,env(safe-area-inset-bottom))]" aria-label="Main">
      {NAV_GROUPS.map((group) => {
        const modules = group.modules.filter(isVisible)
        if (modules.length === 0) return null
        return (
          <div key={group.label} className="mb-3">
            <p className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-white/40 uppercase">{group.label}</p>
            {modules.map((mod) => {
              const active = isModuleActive(mod, pathname)
              const hasItems = !!mod.items?.length
              const open = expanded === mod.href
              const rowClass = cn(
                "flex min-h-11 flex-1 items-center gap-3 rounded-lg px-3 text-sm font-medium text-white/75 hover:bg-white/10 hover:text-white",
                active && "bg-highlight text-white"
              )
              return (
                <div key={mod.href}>
                  {hasItems ? (
                    <button type="button" className={cn(rowClass, "w-full text-left")} aria-expanded={open} onClick={() => setExpanded(open ? null : mod.href)}>
                      <mod.icon className={cn("size-4.5 shrink-0", mod.color)} strokeWidth={1.5} />
                      <span className="flex-1">{mod.label}</span>
                      <ChevronDown className={cn("size-4 shrink-0 text-white/50 transition-transform", open && "rotate-180")} />
                    </button>
                  ) : (
                    <Link href={mod.href} onClick={onNavigate} className={rowClass}>
                      <mod.icon className={cn("size-4.5 shrink-0", mod.color)} strokeWidth={1.5} />
                      {mod.label}
                    </Link>
                  )}
                  {hasItems && open && (
                    <div className="mt-0.5 mb-1 ml-5 border-l border-white/10 pl-2">
                      {mod.items!.map((item) => {
                        const path = hrefPath(item.href)
                        const itemActive = item.exact ? pathname === path : pathname.startsWith(path) && !item.href.includes("#")
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={onNavigate}
                            className={cn(
                              "flex min-h-10 items-center rounded-md px-3 text-sm text-white/65 hover:bg-white/10 hover:text-white",
                              itemActive && "bg-white/10 font-medium text-white"
                            )}
                          >
                            {item.label}
                          </Link>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )
      })}
    </nav>
  )
}
