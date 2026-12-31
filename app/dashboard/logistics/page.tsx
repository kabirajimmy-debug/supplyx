import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { LogisticsDashboard } from "@/components/logistics/logistics-dashboard"

export default function LogisticsOverviewPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Logistics" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Logistics" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <LogisticsDashboard />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
