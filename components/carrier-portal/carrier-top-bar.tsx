"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { LogOut, Ship } from "lucide-react"

import { Button } from "@/components/ui/button"
import { authClient } from "@/lib/auth-client"
import { cn } from "@/lib/utils"

const NAV = [
  { label: "My Shipments", href: "/carrier-portal" },
  { label: "Open Jobs", href: "/carrier-portal/transport-jobs" },
]

export function CarrierTopBar({ carrierName, userName }: { carrierName: string; userName: string }) {
  const router = useRouter()
  const pathname = usePathname()

  async function handleLogout() {
    await authClient.signOut({
      fetchOptions: { onSuccess: () => router.push("/auth/sign-in") },
    })
  }

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-card px-4 md:px-6">
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2">
          <Ship className="size-5 text-brand" />
          <div>
            <p className="text-sm font-semibold text-ink">{carrierName}</p>
            <p className="text-xs text-ink-muted">Carrier portal · {userName}</p>
          </div>
        </div>
        <nav className="hidden gap-4 sm:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "text-sm font-medium text-ink-muted hover:text-ink",
                (item.href === "/carrier-portal" ? pathname === item.href : pathname.startsWith(item.href)) && "text-brand"
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
      <Button variant="ghost" size="sm" onClick={handleLogout}>
        <LogOut className="size-4" /> Sign out
      </Button>
    </header>
  )
}
