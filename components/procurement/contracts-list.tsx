"use client"

import { useMemo } from "react"
import Link from "next/link"
import { FileSignature } from "lucide-react"

import { useContracts } from "@/hooks/use-contracts"
import { EmptyState } from "@/components/empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { CONTRACT_STATUS_CONFIG } from "@/lib/status-config"

const EXPIRY_WARNING_DAYS = 30

export function ContractsList() {
  const { data } = useContracts()
  // eslint-disable-next-line react-hooks/purity
  const now = useMemo(() => Date.now(), [])

  if (data.contracts.length === 0) {
    return (
      <EmptyState
        icon={FileSignature}
        title="No contracts yet"
        description="Track framework agreements and purchase contracts with expiry alerts."
        action={
          <Button render={<Link href="/dashboard/contracts/new" />} nativeButton={false}>
            New contract
          </Button>
        }
      />
    )
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <th className="px-4 py-3">Title</th>
            <th className="px-4 py-3">Supplier</th>
            <th className="px-4 py-3">Type</th>
            <th className="px-4 py-3">End date</th>
            <th className="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {data.contracts.map((c) => {
            const config = CONTRACT_STATUS_CONFIG[c.status] ?? { label: c.status, tone: "faint" as const }
            const daysToExpiry = Math.ceil((new Date(c.endDate).getTime() - now) / 86400000)
            const expiringSoon = c.status === "ACTIVE" && daysToExpiry >= 0 && daysToExpiry <= EXPIRY_WARNING_DAYS
            return (
              <tr key={c.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                <td className="px-4 py-3 font-medium text-ink">{c.title}</td>
                <td className="px-4 py-3 text-ink-muted">{c.supplier.name}</td>
                <td className="px-4 py-3 text-ink-muted capitalize">{c.type}</td>
                <td className="px-4 py-3 text-ink-muted">
                  {new Date(c.endDate).toLocaleDateString()}
                  {expiringSoon && <StatusBadge label={`Expires in ${daysToExpiry}d`} tone="warning" className="ml-2" />}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge label={config.label} tone={config.tone} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
