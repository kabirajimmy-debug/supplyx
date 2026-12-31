"use client"

import { FileCheck } from "lucide-react"

import { useMyRespondedQuotations } from "@/hooks/use-trading-community"
import { StatusBadge, type StatusTone } from "@/components/status-badge"
import { EmptyState } from "@/components/empty-state"
import { Card, CardContent } from "@/components/ui/card"

const STATUS_TONE: Record<string, StatusTone> = {
  SUBMITTED: "info",
  AWARDED: "success",
  REJECTED: "danger",
}

export function MyQuotations() {
  const { data } = useMyRespondedQuotations()

  if (data.quotations.length === 0) {
    return (
      <EmptyState
        icon={FileCheck}
        title="No quotations submitted yet"
        description="Quotations you submit against other organizations' community RFQs will show up here, including their status through award and purchase order."
      />
    )
  }

  return (
    <div className="space-y-3">
      {data.quotations.map((q) => (
        <Card key={q.id}>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="font-medium text-ink">{q.rfq.title}</p>
              <p className="text-xs text-ink-faint">
                Buyer: {q.org.name}
                {q.org.country ? ` · ${q.org.country}` : ""} · {q.currency}
              </p>
              {q.purchaseOrders.length > 0 && (
                <p className="mt-1 text-xs text-success">PO {q.purchaseOrders[0].poNumber} created</p>
              )}
            </div>
            <StatusBadge label={q.status} tone={STATUS_TONE[q.status] ?? "faint"} />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
