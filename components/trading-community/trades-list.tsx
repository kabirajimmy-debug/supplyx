"use client"

import Link from "next/link"
import { Handshake } from "lucide-react"

import { useTrades } from "@/hooks/use-trades"
import { StatusBadge, type StatusTone } from "@/components/status-badge"
import { EmptyState } from "@/components/empty-state"
import { Card, CardContent } from "@/components/ui/card"

const STATUS_TONE: Record<string, StatusTone> = {
  RFQ_OPEN: "faint",
  NEGOTIATION: "info",
  AWARDED: "success",
  PO_CREATED: "success",
  IN_TRANSIT: "info",
  CUSTOMS: "warning",
  DELIVERED: "success",
  COMPLETED: "success",
  CANCELLED: "danger",
}

export function TradesList() {
  const { data } = useTrades()

  if (data.trades.length === 0) {
    return (
      <EmptyState
        icon={Handshake}
        title="No trades yet"
        description="A Trade Room is created automatically the moment a community RFQ you're involved in gets awarded and a Purchase Order is generated."
      />
    )
  }

  return (
    <div className="space-y-3">
      {data.trades.map((trade) => (
        <Link key={trade.id} href={`/dashboard/trading-community/trades/${trade.id}`}>
          <Card className="transition-colors hover:border-brand">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="font-medium text-ink">
                  GSC-TRD-{String(trade.tradeSeq).padStart(6, "0")} · {trade.buyerOrg.name} ↔ {trade.sellerOrg.name}
                </p>
                <p className="text-xs text-ink-faint">Updated {new Date(trade.updatedAt).toLocaleDateString()}</p>
              </div>
              <StatusBadge label={trade.status.replaceAll("_", " ")} tone={STATUS_TONE[trade.status] ?? "faint"} />
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  )
}
