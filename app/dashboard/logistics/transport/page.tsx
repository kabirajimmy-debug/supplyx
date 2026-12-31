import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { TransportJobsList } from "@/components/logistics/transport-jobs-list"

export default function TransportJobsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Transport Marketplace"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Logistics", href: "/dashboard/logistics/shipments" }, { label: "Transport Marketplace" }]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <TransportJobsList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
