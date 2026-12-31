"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { useTransitionSupplier } from "@/hooks/use-suppliers"
import { SUPPLIER_STATUS_ORDER } from "@/lib/validations/supplier"
import { SUPPLIER_STATUS_CONFIG } from "@/lib/status-config"

export function SupplierStatusActions({ supplierId, status }: { supplierId: string; status: string }) {
  const transition = useTransitionSupplier(supplierId)
  const [pendingStatus, setPendingStatus] = useState<string | null>(null)

  const currentIndex = SUPPLIER_STATUS_ORDER.indexOf(status as (typeof SUPPLIER_STATUS_ORDER)[number])
  const nextStatus = currentIndex >= 0 && currentIndex < SUPPLIER_STATUS_ORDER.length - 1 ? SUPPLIER_STATUS_ORDER[currentIndex + 1] : null
  const canReject = status !== "REJECTED" && status !== "ACTIVE"
  const canSuspend = status === "ACTIVE"

  async function handleTransition(next: string) {
    setPendingStatus(next)
    try {
      await transition.mutateAsync({ status: next })
      toast.success(`Moved to ${SUPPLIER_STATUS_CONFIG[next]?.label ?? next}`)
    } catch {
      toast.error("Couldn't update status — please try again")
    } finally {
      setPendingStatus(null)
    }
  }

  if (status === "REJECTED" || status === "SUSPENDED") {
    return <p className="text-sm text-ink-muted">This supplier is {SUPPLIER_STATUS_CONFIG[status]?.label.toLowerCase()}.</p>
  }

  return (
    <div className="flex flex-wrap gap-2">
      {nextStatus && (
        <Button size="sm" disabled={transition.isPending} onClick={() => handleTransition(nextStatus)}>
          {pendingStatus === nextStatus && transition.isPending
            ? "Moving..."
            : `Advance to ${SUPPLIER_STATUS_CONFIG[nextStatus]?.label ?? nextStatus}`}
        </Button>
      )}
      {canSuspend && (
        <Button size="sm" variant="outline" disabled={transition.isPending} onClick={() => handleTransition("SUSPENDED")}>
          Suspend
        </Button>
      )}
      {canReject && (
        <Button size="sm" variant="destructive" disabled={transition.isPending} onClick={() => handleTransition("REJECTED")}>
          Reject
        </Button>
      )}
    </div>
  )
}
