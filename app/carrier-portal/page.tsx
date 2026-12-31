import { Suspense } from "react"

import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { CarrierShipmentsList } from "@/components/carrier-portal/carrier-shipments-list"

export default function CarrierPortalPage() {
  return (
    <div className="p-4 md:p-6">
      <h1 className="mb-4 text-lg font-bold text-ink">Your shipments</h1>
      <ErrorBoundary>
        <Suspense fallback={<TableSkeleton />}>
          <CarrierShipmentsList />
        </Suspense>
      </ErrorBoundary>
    </div>
  )
}
