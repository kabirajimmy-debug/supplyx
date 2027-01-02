"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Copy, ExternalLink } from "lucide-react"

import { apiFetch } from "@/lib/api-client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

type Portal = { enabled: boolean; enabledAt?: string | null; url: string | null }

/** Issue, rotate or revoke a supplier's portal link. */
export function SupplierPortalCard({ supplierId }: { supplierId: string }) {
  const qc = useQueryClient()
  const key = ["supplier-portal", supplierId]
  const { data, isLoading } = useQuery({ queryKey: key, queryFn: () => apiFetch<Portal>(`/api/v1/suppliers/${supplierId}/portal`) })
  const change = useMutation({
    mutationFn: (action: "enable" | "revoke") => apiFetch<Portal>(`/api/v1/suppliers/${supplierId}/portal`, { method: "POST", body: JSON.stringify({ action }) }),
    onSuccess: (d) => qc.setQueryData(key, d),
  })

  async function run(action: "enable" | "revoke") {
    if (data?.enabled && !window.confirm(action === "revoke" ? "Turn off the portal? The current link stops working." : "Issue a new link? The current link stops working.")) return
    try {
      await change.mutateAsync(action)
      toast.success(action === "revoke" ? "Portal link turned off" : "Portal link ready. Copy it and send it to the supplier")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong")
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Supplier portal</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-ink-muted">
          A private link where this supplier sees their purchase orders, confirms them with a delivery date, tells you what they&apos;ve shipped, submits invoices and checks what&apos;s been paid. No
          login needed; anyone with the link can use it, so only send it to the supplier.
        </p>
        {isLoading ? (
          <Skeleton className="h-9 w-full" />
        ) : data?.enabled && data.url ? (
          <>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded bg-muted px-2 py-1.5 text-xs text-ink">{data.url}</code>
              <Button
                size="sm"
                variant="outline"
                aria-label="Copy link"
                onClick={async () => {
                  await navigator.clipboard.writeText(data.url!)
                  toast.success("Link copied")
                }}
              >
                <Copy className="size-4" />
              </Button>
              <Button size="sm" variant="outline" aria-label="Open portal" render={<a href={data.url} target="_blank" rel="noreferrer" />} nativeButton={false}>
                <ExternalLink className="size-4" />
              </Button>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => run("enable")} disabled={change.isPending}>
                New link
              </Button>
              <Button size="sm" variant="ghost" onClick={() => run("revoke")} disabled={change.isPending}>
                Turn off
              </Button>
            </div>
          </>
        ) : (
          <Button size="sm" onClick={() => run("enable")} disabled={change.isPending}>
            Create portal link
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
