"use client"

import { useRouter } from "next/navigation"
import Link from "next/link"
import { LogOut, ShieldAlert } from "lucide-react"

import { BrandMark } from "@/components/brand-mark"
import { Button } from "@/components/ui/button"
import { authClient } from "@/lib/auth-client"

export function SuperAdminHeader({ userName }: { userName: string }) {
  const router = useRouter()

  async function handleLogout() {
    await authClient.signOut({
      fetchOptions: { onSuccess: () => router.push("/auth/sign-in") },
    })
  }

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-white/10 bg-brand-dark px-4 md:px-5">
      <Link href="/superadmin" className="flex items-center gap-2">
        <BrandMark size={26} />
        <span className="text-sm font-bold whitespace-nowrap text-white">Global Supply Chain Cloud</span>
      </Link>

      <span className="flex items-center gap-1.5 rounded-full bg-violet/20 px-2.5 py-1 text-xs font-semibold text-violet">
        <ShieldAlert className="size-3.5" /> Super Admin
      </span>

      <div className="flex flex-1 items-center justify-end gap-3">
        <span className="hidden text-sm text-white/60 sm:block">{userName}</span>
        <Button variant="ghost" size="sm" onClick={handleLogout} className="text-white/70 hover:bg-white/10 hover:text-white">
          <LogOut className="size-4" /> Sign out
        </Button>
      </div>
    </header>
  )
}
