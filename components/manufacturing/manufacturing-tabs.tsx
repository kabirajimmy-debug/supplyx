"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

const TABS = [
  { label: "Overview", href: "/dashboard/manufacturing", exact: true },
  { label: "BOMs", href: "/dashboard/manufacturing/boms" },
  { label: "Production Orders", href: "/dashboard/manufacturing/production-orders" },
  { label: "MRP", href: "/dashboard/manufacturing/mrp" },
]

export function ManufacturingTabs() {
  const pathname = usePathname()
  return (
    <div className="flex gap-1 border-b border-border px-4 md:px-6">
      {TABS.map((tab) => {
        const isActive = "exact" in tab && tab.exact ? pathname === tab.href : pathname.startsWith(tab.href)
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "border-b-2 px-3 py-2.5 text-sm font-medium text-ink-muted hover:text-ink",
              isActive && "border-brand text-ink"
            )}
          >
            {tab.label}
          </Link>
        )
      })}
    </div>
  )
}
