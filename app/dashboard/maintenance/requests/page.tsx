import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { MaintenanceRequestsList } from "@/components/maintenance/maintenance-requests-list"

export default function MaintenanceRequestsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Maintenance" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Maintenance" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <MaintenanceRequestsList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
