"use client"

import Link from "next/link"
import { Plus, Truck } from "lucide-react"

import { useCarriers } from "@/hooks/use-carriers"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/empty-state"
import { StatusBadge } from "@/components/status-badge"

const CARRIER_TYPE_LABELS: Record<string, string> = {
  ROAD: "Road",
  AIR: "Air",
  OCEAN: "Ocean",
  RAIL: "Rail",
  COURIER: "Courier",
  FREIGHT_FORWARDER: "Freight Forwarder",
  THIRD_PARTY_LOGISTICS: "3PL",
  CUSTOMS_AGENT: "Customs Agent",
}

const STATUS_TONE: Record<string, "success" | "faint" | "danger"> = {
  ACTIVE: "success",
  INACTIVE: "faint",
  BLOCKED: "danger",
}

export function CarriersList() {
  const { data } = useCarriers()

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" render={<Link href="/dashboard/logistics/carriers/new" />} nativeButton={false}>
          <Plus className="size-4" /> Add carrier
        </Button>
      </div>

      {data.carriers.length === 0 ? (
        <EmptyState icon={Truck} title="No carriers yet" description="Add a carrier to assign it to shipments and invite it to the carrier portal." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <th className="px-4 py-3">Carrier</th>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Country</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Shipments</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.carriers.map((c) => (
                <tr key={c.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    <Link href={`/dashboard/logistics/carriers/${c.id}`} className="font-medium text-ink hover:underline">
                      {c.name}
                    </Link>
                    {c.tradingName && <p className="text-xs text-ink-faint">{c.tradingName}</p>}
                  </td>
                  <td className="px-4 py-3 text-ink-muted">{c.carrierCode ?? "—"}</td>
                  <td className="px-4 py-3 text-ink-muted">{c.carrierType ? CARRIER_TYPE_LABELS[c.carrierType] ?? c.carrierType : "—"}</td>
                  <td className="px-4 py-3 text-ink-muted">{c.country ?? "—"}</td>
                  <td className="px-4 py-3 text-ink-muted">{c.contactEmail ?? c.contactName ?? "—"}</td>
                  <td className="px-4 py-3 tabular-nums text-ink-muted">{c._count.shipments}</td>
                  <td className="px-4 py-3">
                    <StatusBadge label={c.status} tone={STATUS_TONE[c.status] ?? "faint"} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
