"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { ChevronDown, Menu, LogOut, UserRound, Sparkles, HelpCircle, Command } from "lucide-react"

import { NAV_ITEMS } from "@/components/dashboard/sidebar-nav"
import { GlobalSearch } from "@/components/dashboard/global-search"
import { BrandMark } from "@/components/brand-mark"
import { NotificationBell } from "@/components/dashboard/notification-bell"
import { useChatPanel } from "@/components/ai/chat-panel-store"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { authClient } from "@/lib/auth-client"

interface EnterpriseHeaderProps {
  user: { name: string; email: string; image?: string | null }
  orgName: string
  roleName?: string | null
  entitledModules: string[] | null
}

export function EnterpriseHeader({ user, orgName, roleName, entitledModules }: EnterpriseHeaderProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const pathname = usePathname()
  const entitledSet = entitledModules ? new Set(entitledModules) : null
  const visibleNavItems = NAV_ITEMS.filter((item) => !entitledSet || !item.moduleKey || entitledSet.has(item.moduleKey))
  const router = useRouter()
  const chatPanel = useChatPanel()

  const isProduction = process.env.NODE_ENV === "production"

  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)

  async function handleLogout() {
    await authClient.signOut({
      fetchOptions: { onSuccess: () => router.push("/auth/sign-in") },
    })
  }

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-card px-4 md:px-5">
      <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setMobileNavOpen(true)}>
        <Menu className="size-5" />
      </Button>

      <Link href="/dashboard" className="hidden shrink-0 items-center gap-2 md:flex">
        <BrandMark size={26} />
        <span className="text-sm font-bold whitespace-nowrap text-ink">Global Supply Chain Cloud</span>
      </Link>

      <div className="mx-1 hidden h-6 w-px bg-border md:block" />

      {/* Org switcher — a user belongs to exactly one organization today
          (User.orgId is a single FK); this is structurally ready to list
          more once multi-org membership exists, but for now it just
          surfaces the current org. */}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<button className="flex shrink-0 items-center gap-1.5 rounded-lg bg-muted/70 px-2.5 py-1.5 text-sm font-semibold text-ink hover:bg-secondary-blue-tint" />}
        >
          {orgName}
          <ChevronDown className="size-3.5 text-ink-muted" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuLabel>{orgName}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled>{orgName} (current)</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <div className="flex flex-1 justify-center px-2">
        <GlobalSearch />
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        <span
          className="hidden items-center gap-1.5 rounded-full border border-success-tint bg-success-tint px-2.5 py-1 text-xs font-medium text-success sm:flex"
          title={isProduction ? "Connected to production data" : "Development environment"}
        >
          <span className="size-1.5 rounded-full bg-success" />
          {isProduction ? "Production" : "Development"}
        </span>

        <Button
          variant="ghost"
          size="icon"
          title="AI Assistant"
          onClick={chatPanel.toggle}
          className="text-violet hover:bg-violet-tint hover:text-violet"
        >
          <Sparkles className="size-[18px]" />
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon" title="Help" />}>
            <HelpCircle className="size-[18px]" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel>Keyboard shortcuts</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <div className="flex items-center justify-between px-2 py-1.5 text-sm text-ink-muted">
              <span>Command palette</span>
              <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-xs">
                <Command className="mr-0.5 inline size-3" />K
              </kbd>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={<Link href="/dashboard/documents" />}>Documentation &amp; Guides</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <NotificationBell />

        <DropdownMenu>
          <DropdownMenuTrigger render={<button className="ml-1 flex items-center gap-2 rounded-full pr-1" />}>
            <Avatar size="sm">
              <AvatarImage src={user.image ?? ""} alt={user.name} />
              <AvatarFallback className="bg-brand-tint text-brand-dark">{initials}</AvatarFallback>
            </Avatar>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="flex flex-col">
              <span className="text-sm font-semibold text-ink">{user.name}</span>
              <span className="text-xs font-normal text-ink-muted">{user.email}</span>
              {roleName && <span className="mt-0.5 text-xs font-normal text-ink-faint">{roleName}</span>}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={<Link href="/profile" />}>
              <UserRound className="size-4" /> Profile
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} variant="destructive">
              <LogOut className="size-4" /> Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" className="w-64 border-0 bg-sidebar p-0 text-white">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="flex items-center gap-2 p-4">
            <BrandMark size={32} />
            <span className="font-bold">Global Supply Chain Cloud</span>
          </div>
          <nav className="flex flex-col gap-0.5 p-2">
            {visibleNavItems.map((item) => {
              const isActive = item.href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileNavOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-white/70 hover:bg-white/10 hover:text-white",
                    isActive && "bg-highlight text-white"
                  )}
                >
                  <item.icon className="size-4.5" strokeWidth={1.5} />
                  {item.label}
                </Link>
              )
            })}
          </nav>
        </SheetContent>
      </Sheet>
    </header>
  )
}
