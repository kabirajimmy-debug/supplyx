import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { MaintenanceCalendar } from "@/components/maintenance/maintenance-calendar"

export default function MaintenanceCalendarPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Maintenance" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Maintenance" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <MaintenanceCalendar />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
