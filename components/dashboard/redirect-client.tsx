"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Loader2 } from "lucide-react"

/**
 * Client-side navigation for cases where next/navigation's server-side
 * redirect() has proven unreliable in this app's Next.js 16 + Turbopack dev
 * setup: a redirect() thrown from inside app/dashboard/layout.tsx (even
 * right after its first await) sometimes doesn't produce a real HTTP
 * redirect — the response streams back 200 with app/error.tsx's generic
 * error UI instead. router.replace() from a mounted client component is a
 * completely different, JS-driven mechanism and reliably navigates in a
 * real browser. The visible link is a fallback for the moment before JS
 * takes over (and for any environment where it doesn't run at all).
 */
export function RedirectClient({ to, label }: { to: string; label: string }) {
  const router = useRouter()

  useEffect(() => {
    router.replace(to)
  }, [router, to])

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <Loader2 className="size-5 animate-spin text-brand" />
      <p className="text-sm text-ink-muted">
        Redirecting to{" "}
        <Link href={to} className="font-medium text-brand hover:underline">
          {label}
        </Link>
        ...
      </p>
    </div>
  )
}
