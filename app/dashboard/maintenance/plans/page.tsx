import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { MaintenancePlansList } from "@/components/maintenance/maintenance-plans-list"

export default function MaintenancePlansPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Maintenance" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Maintenance" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <MaintenancePlansList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
