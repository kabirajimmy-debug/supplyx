"use client"

import { useEffect } from "react"
import { AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BrandMark } from "@/components/brand-mark"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background px-6 text-center">
      <BrandMark size={48} />
      <div className="flex flex-col items-center gap-2">
        <AlertTriangle className="size-8 text-danger" strokeWidth={1.5} />
        <h1 className="text-2xl font-bold tracking-tight text-ink">Something went wrong</h1>
        <p className="max-w-sm text-sm text-ink-muted">
          An unexpected error occurred. Try again, and contact support if it keeps happening.
        </p>
        {error.digest && <p className="text-xs text-ink-faint">Reference: {error.digest}</p>}
      </div>
      <Button onClick={reset}>Try again</Button>
    </div>
  )
}
