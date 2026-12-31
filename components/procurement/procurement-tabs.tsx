"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

const TABS = [
  { label: "Requisitions", href: "/dashboard/procurement/requisitions" },
  { label: "RFQs", href: "/dashboard/procurement/rfqs" },
  { label: "Purchase Orders", href: "/dashboard/procurement/purchase-orders" },
  { label: "Contracts", href: "/dashboard/contracts" },
  { label: "Spend Analysis", href: "/dashboard/procurement/spend" },
]

export function ProcurementTabs() {
  const pathname = usePathname()
  return (
    <div className="flex gap-1 border-b border-border px-4 md:px-6">
      {TABS.map((tab) => {
        const isActive = pathname.startsWith(tab.href)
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
