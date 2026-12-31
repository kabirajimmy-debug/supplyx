"use client"

import Link from "next/link"
import { FileSearch } from "lucide-react"

import { useRfqs } from "@/hooks/use-rfqs"
import { EmptyState } from "@/components/empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { RFQ_STATUS_CONFIG } from "@/lib/status-config"

export function RfqsList() {
  const { data } = useRfqs()

  if (data.rfqs.length === 0) {
    return (
      <EmptyState
        icon={FileSearch}
        title="No RFQs yet"
        description="Create an RFQ and invite suppliers to quote."
        action={
          <Button render={<Link href="/dashboard/procurement/rfqs/new" />} nativeButton={false}>
            New RFQ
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
            <th className="px-4 py-3">Invited suppliers</th>
            <th className="px-4 py-3">Quotes</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Due</th>
          </tr>
        </thead>
        <tbody>
          {data.rfqs.map((rfq) => {
            const config = RFQ_STATUS_CONFIG[rfq.status] ?? { label: rfq.status, tone: "faint" as const }
            return (
              <tr key={rfq.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                <td className="px-4 py-3">
                  <Link href={`/dashboard/procurement/rfqs/${rfq.id}`} className="font-medium text-ink hover:text-brand">
                    {rfq.title}
                  </Link>
                </td>
                <td className="px-4 py-3 text-ink-muted">{rfq.invites.map((i) => i.supplier.name).join(", ") || "—"}</td>
                <td className="px-4 py-3 text-ink-muted">{rfq._count.quotations}</td>
                <td className="px-4 py-3">
                  <StatusBadge label={config.label} tone={config.tone} />
                </td>
                <td className="px-4 py-3 text-ink-muted">{rfq.dueDate ? new Date(rfq.dueDate).toLocaleDateString() : "—"}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
