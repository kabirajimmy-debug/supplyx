import { Suspense } from "react"

import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { CarrierTransportJobs } from "@/components/carrier-portal/carrier-transport-jobs"

export default function CarrierPortalTransportJobsPage() {
  return (
    <div className="p-4 md:p-6">
      <h1 className="mb-4 text-lg font-bold text-ink">Open transport jobs</h1>
      <ErrorBoundary>
        <Suspense fallback={<TableSkeleton />}>
          <CarrierTransportJobs />
        </Suspense>
      </ErrorBoundary>
    </div>
  )
}
