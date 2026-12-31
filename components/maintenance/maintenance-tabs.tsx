"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

const TABS = [
  { label: "Overview", href: "/dashboard/maintenance", exact: true },
  { label: "Equipment", href: "/dashboard/maintenance/equipment" },
  { label: "Work Orders", href: "/dashboard/maintenance/work-orders" },
  { label: "Preventive Maintenance", href: "/dashboard/maintenance/plans" },
  { label: "Calendar", href: "/dashboard/maintenance/calendar" },
  { label: "Requests", href: "/dashboard/maintenance/requests" },
  { label: "Technicians", href: "/dashboard/maintenance/technicians" },
  { label: "Vendors", href: "/dashboard/maintenance/vendors" },
]

export function MaintenanceTabs() {
  const pathname = usePathname()
  return (
    <div className="overflow-x-auto border-b border-border px-4 md:px-6">
      <div className="flex w-max gap-1">
        {TABS.map((tab) => {
          const isActive = tab.exact ? pathname === tab.href : pathname.startsWith(tab.href)
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "shrink-0 border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap text-ink-muted hover:text-ink",
                isActive && "border-brand text-ink"
              )}
            >
              {tab.label}
            </Link>
          )
        })}
      </div>
    </div>
  )
}
