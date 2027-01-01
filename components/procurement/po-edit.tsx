"use client"

import { usePurchaseOrder } from "@/hooks/use-purchase-orders"
import { PoForm } from "@/components/procurement/po-form"

export function PoEdit({ id }: { id: string }) {
  const { data: po } = usePurchaseOrder(id)
  if (!["DRAFT", "PENDING_APPROVAL", "APPROVED"].includes(po.status)) {
    return <p className="text-sm text-ink-muted">This purchase order can no longer be amended ({po.status.toLowerCase().replace("_", " ")}).</p>
  }
  return <PoForm po={po} />
}
