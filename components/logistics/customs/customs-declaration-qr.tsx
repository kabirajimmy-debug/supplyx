"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Copy } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

/**
 * On-screen "here's the verification link" affordance — the QR image itself
 * is generated server/PDF-side elsewhere. Prefers NEXT_PUBLIC_APP_URL when
 * set (available at SSR time); otherwise falls back to window.location.origin
 * once mounted on the client, matching the copy-link pattern used for RFQ
 * public invites (see components/procurement/rfq-detail.tsx).
 */
export function CustomsDeclarationQr({ verifyToken, declarationNumber }: { verifyToken: string; declarationNumber: string }) {
  const [origin, setOrigin] = useState(process.env.NEXT_PUBLIC_APP_URL ?? "")

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_APP_URL) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- window.location is only available post-mount; this is a one-time SSR->CSR sync, not derived state
      setOrigin(window.location.origin)
    }
  }, [])

  const verifyUrl = `${origin}/verify/customs/${verifyToken}`

  function handleCopy() {
    navigator.clipboard.writeText(verifyUrl)
    toast.success("Link copied")
  }

  return (
    <div className="space-y-2 rounded-xl border border-border p-4">
      <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">Scan to verify document</p>
      <div className="flex items-center gap-2">
        <Input readOnly value={verifyUrl} className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
        <Button type="button" variant="outline" size="sm" onClick={handleCopy}>
          <Copy className="size-4" /> Copy link
        </Button>
      </div>
      <p className="text-xs text-ink-faint">
        Confirms declaration {declarationNumber} exists in the system — not a customs authority clearance.
      </p>
    </div>
  )
}
