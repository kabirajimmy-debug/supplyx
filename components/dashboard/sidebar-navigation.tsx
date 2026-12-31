"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronDown, ChevronsLeft, ChevronsRight } from "lucide-react"

import { NAV_GROUPS, type NavModule } from "@/components/dashboard/sidebar-nav"
import { cn } from "@/lib/utils"

const COLLAPSE_STORAGE_KEY = "gscc:sidebar-collapsed"

function isModuleActive(mod: NavModule, pathname: string) {
  if (mod.items?.length) {
    return mod.items.some((item) => (item.exact ? pathname === item.href : pathname.startsWith(item.href)))
  }
  if (mod.href.includes("#")) return false
  return mod.exact ? pathname === mod.href : pathname.startsWith(mod.href)
}

export function SidebarNavigation({ entitledModules }: { entitledModules: string[] | null }) {
  const pathname = usePathname()
  const [collapsed, setCollapsed] = useState(false)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const entitledSet = entitledModules ? new Set(entitledModules) : null

  function isVisible(mod: NavModule) {
    // null = no plan assigned yet (existing orgs pre-dating entitlements) — show everything, don't regress access.
    if (!entitledSet || !mod.moduleKey) return true
    return entitledSet.has(mod.moduleKey)
  }

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only available post-mount; one-time SSR->CSR sync, not derived state
      setCollapsed(localStorage.getItem(COLLAPSE_STORAGE_KEY) === "1")
    } catch {
      // localStorage unavailable (private browsing, etc.) — default expanded is fine
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- auto-expanding the active mod on navigation is an external-event (route change) reaction, not something derivable during render
    setExpanded((prev) => {
      const next = new Set(prev)
      for (const group of NAV_GROUPS) {
        for (const mod of group.modules) {
          if (mod.items?.length && isModuleActive(mod, pathname)) next.add(mod.label)
        }
      }
      return next
    })
  }, [pathname])

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem(COLLAPSE_STORAGE_KEY, next ? "1" : "0")
      } catch {
        // ignore — collapse state just won't persist this session
      }
      return next
    })
  }

  function toggleExpanded(label: string) {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(label)) next.delete(label)
      else next.add(label)
      return next
    })
  }

  return (
    <nav
      className={cn(
        "hidden shrink-0 flex-col overflow-y-auto border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-150 md:flex",
        collapsed ? "w-16" : "w-64"
      )}
    >
      <div className="flex-1 space-y-4 py-3">
        {NAV_GROUPS.map((group) => {
          const visibleModules = group.modules.filter(isVisible)
          if (visibleModules.length === 0) return null
          return (
          <div key={group.label}>
            {!collapsed && (
              <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-white/40 uppercase">{group.label}</p>
            )}
            <div className="space-y-0.5 px-1.5">
              {visibleModules.map((mod) => {
                const active = isModuleActive(mod, pathname)
                const isExpanded = expanded.has(mod.label)
                const hasItems = !!mod.items?.length
                return (
                  <div key={mod.label}>
                    <div
                      className={cn(
                        "group flex items-center rounded-lg text-sm font-medium text-white/70 transition-colors duration-150 hover:bg-sidebar-accent hover:text-white",
                        active && "bg-sidebar-accent text-white"
                      )}
                    >
                      <Link
                        href={mod.href}
                        title={collapsed ? mod.label : undefined}
                        className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5 py-2"
                        onClick={() => {
                          if (hasItems) setExpanded((prev) => new Set(prev).add(mod.label))
                        }}
                      >
                        <mod.icon
                          className={cn("size-[18px] shrink-0", !active && mod.color, active && "text-white")}
                          strokeWidth={1.75}
                        />
                        {!collapsed && <span className="truncate">{mod.label}</span>}
                        {!collapsed && active && <span className="ml-auto size-1.5 shrink-0 rounded-full bg-sidebar-primary" />}
                      </Link>
                      {!collapsed && hasItems && (
                        <button
                          type="button"
                          onClick={() => toggleExpanded(mod.label)}
                          className="px-1.5 py-2 text-white/40 hover:text-white"
                          aria-label={isExpanded ? `Collapse ${mod.label}` : `Expand ${mod.label}`}
                        >
                          <ChevronDown className={cn("size-3.5 transition-transform duration-150", isExpanded && "rotate-180")} />
                        </button>
                      )}
                    </div>
                    {!collapsed && hasItems && isExpanded && (
                      <div className="mt-0.5 mb-1 ml-[26px] space-y-0.5 border-l border-white/10 pl-3">
                        {mod.items!.map((item) => {
                          const itemActive = item.exact ? pathname === item.href : pathname.startsWith(item.href)
                          return (
                            <Link
                              key={item.href}
                              href={item.href}
                              className={cn(
                                "block rounded-md px-2.5 py-1.5 text-[13px] text-white/60 transition-colors duration-150 hover:bg-sidebar-accent hover:text-white",
                                itemActive && "bg-sidebar-accent text-white"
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
          </div>
          )
        })}
      </div>

      <button
        type="button"
        onClick={toggleCollapsed}
        className="flex items-center gap-2 border-t border-sidebar-border px-3 py-2.5 text-xs font-medium text-white/50 hover:bg-sidebar-accent hover:text-white"
      >
        {collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
        {!collapsed && "Collapse"}
      </button>
    </nav>
  )
}
