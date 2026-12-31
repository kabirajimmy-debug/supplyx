import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { ProcurementDashboard } from "@/components/procurement/procurement-dashboard"

export default function ProcurementOverviewPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Procurement" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Procurement" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <ProcurementDashboard />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
