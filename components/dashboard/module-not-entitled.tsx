import Link from "next/link"
import { Lock } from "lucide-react"

import { Button } from "@/components/ui/button"

export function ModuleNotEntitled() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-muted text-ink-muted">
        <Lock className="size-5" />
      </span>
      <h1 className="text-lg font-bold text-ink">This module isn&apos;t included in your plan</h1>
      <p className="max-w-sm text-sm text-ink-muted">
        Contact your organisation administrator or Global Supply Chain Cloud support to add this module to your
        subscription.
      </p>
      <Button render={<Link href="/dashboard" />} nativeButton={false}>
        Back to dashboard
      </Button>
    </div>
  )
}
