"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { LayoutDashboard, Building2, Layers, Users, ScrollText, Handshake } from "lucide-react"

import { cn } from "@/lib/utils"

const NAV = [
  { label: "Overview", href: "/superadmin", icon: LayoutDashboard, exact: true },
  { label: "Organisations", href: "/superadmin/organizations", icon: Building2 },
  { label: "Trading Community", href: "/superadmin/trading-community", icon: Handshake },
  { label: "Plans", href: "/superadmin/plans", icon: Layers },
  { label: "Users", href: "/superadmin/users", icon: Users },
  { label: "Audit Logs", href: "/superadmin/audit", icon: ScrollText },
]

export function SuperAdminNav() {
  const pathname = usePathname()

  return (
    <nav className="hidden w-60 shrink-0 flex-col gap-0.5 border-r border-white/10 bg-brand p-3 md:flex">
      <p className="px-2 pb-2 text-[11px] font-semibold tracking-wider text-white/40 uppercase">Super Admin</p>
      {NAV.map((item) => {
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href)
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-white/70 transition-colors duration-150 hover:bg-violet/20 hover:text-white",
              active && "bg-violet text-white"
            )}
          >
            <item.icon className="size-[18px] shrink-0" strokeWidth={1.75} />
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}
