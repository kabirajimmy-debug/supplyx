"use client"

import { useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { FileStack } from "lucide-react"

import { useCustomsDeclarations } from "@/hooks/use-customs-declarations"
import { CUSTOMS_DECLARATION_STATUSES } from "@/lib/validations/customs"
import { CUSTOMS_DECLARATION_STATUS_CONFIG, CUSTOMS_DECLARATION_TYPE_CONFIG } from "@/lib/status-config"
import { EmptyState } from "@/components/empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const TYPE_TABS = [
  { value: "", label: "All" },
  { value: "IMPORT", label: "Import" },
  { value: "EXPORT", label: "Export" },
  { value: "TRANSIT", label: "Transit" },
] as const

export function CustomsDeclarationsList() {
  const searchParams = useSearchParams()
  const shipmentId = searchParams.get("shipmentId") ?? undefined
  const [type, setType] = useState<string>(searchParams.get("type") ?? "")
  const [status, setStatus] = useState<string>(searchParams.get("status") ?? "")
  const [q, setQ] = useState("")

  const { data } = useCustomsDeclarations({
    type: type || undefined,
    status: status || undefined,
    q: q || undefined,
    shipmentId,
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
          {TYPE_TABS.map((tab) => (
            <Button
              key={tab.value}
              type="button"
              size="sm"
              variant={type === tab.value ? "default" : "ghost"}
              onClick={() => setType(tab.value)}
            >
              {tab.label}
            </Button>
          ))}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Select value={status || "__all"} onValueChange={(v) => setStatus(v === "__all" ? "" : String(v))}>
            <SelectTrigger className="w-full sm:w-48">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all">All statuses</SelectItem>
              {CUSTOMS_DECLARATION_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {CUSTOMS_DECLARATION_STATUS_CONFIG[s]?.label ?? s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            placeholder="Search declaration #, exporter, consignee..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-full sm:w-72"
          />
        </div>
      </div>

      {data.declarations.length === 0 ? (
        <EmptyState
          icon={FileStack}
          title="No customs declarations yet"
          description="Create a declaration manually, or prefill one from a shipment."
          action={
            <Button render={<Link href="/dashboard/logistics/customs/declarations/new" />} nativeButton={false}>
              New Declaration
            </Button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <th className="px-4 py-3">Declaration #</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Exporter</th>
                <th className="px-4 py-3">Consignee</th>
                <th className="px-4 py-3">Route</th>
                <th className="px-4 py-3">Total Payable</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Updated</th>
              </tr>
            </thead>
            <tbody>
              {data.declarations.map((d) => {
                const typeConfig = CUSTOMS_DECLARATION_TYPE_CONFIG[d.declarationType] ?? {
                  label: d.declarationType,
                  tone: "faint" as const,
                }
                const statusConfig = CUSTOMS_DECLARATION_STATUS_CONFIG[d.status] ?? {
                  label: d.status,
                  tone: "faint" as const,
                }
                return (
                  <tr key={d.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/logistics/customs/declarations/${d.id}`}
                        className="font-medium text-ink hover:text-brand"
                      >
                        {d.declarationNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge label={typeConfig.label} tone={typeConfig.tone} />
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{d.exporterName ?? "—"}</td>
                    <td className="px-4 py-3 text-ink-muted">{d.consigneeName ?? "—"}</td>
                    <td className="px-4 py-3 text-ink-muted">
                      {d.countryOfOrigin ?? "—"} → {d.countryOfDestination ?? "—"}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-ink-muted">{d.totalPayable ?? "—"}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <StatusBadge label={statusConfig.label} tone={statusConfig.tone} />
                        {d.onHold && <StatusBadge label="On Hold" tone="warning" />}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{new Date(d.updatedAt).toLocaleDateString()}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
