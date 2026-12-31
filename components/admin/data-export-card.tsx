"use client"

import { useState } from "react"
import { Download } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

/**
 * Administration → Organization: download everything this organization owns
 * in one file. The same file can be used to put this organization's records
 * back after a loss (see docs/backup-and-recovery.md).
 */
export function DataExportCard() {
  const [busy, setBusy] = useState(false)

  async function download() {
    setBusy(true)
    try {
      const res = await fetch("/api/v1/admin/export")
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error ?? "The export failed")
      }
      const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "organization-data.sxexport.gz"
      const url = URL.createObjectURL(await res.blob())
      const link = document.createElement("a")
      link.href = url
      link.download = name
      link.click()
      URL.revokeObjectURL(url)
      toast.success("Export downloaded")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The export failed")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Your data</CardTitle>
        <CardDescription>
          Download every record your organization holds — suppliers, products, orders, shipments, inventory, documents metadata and more — as one file.
          Passwords and login sessions are never included. Uploaded files (PDFs, photos) stay in storage and are not in this download.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-3">
        <Button size="sm" variant="outline" onClick={download} disabled={busy}>
          <Download className="size-3.5" />
          {busy ? "Preparing…" : "Download all data"}
        </Button>
        <span className="text-xs text-ink-muted">The platform also takes an encrypted backup of the whole system every night, kept for 30 days.</span>
      </CardContent>
    </Card>
  )
}
