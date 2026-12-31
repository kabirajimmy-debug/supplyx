import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { TechniciansList } from "@/components/maintenance/technicians-list"
import { MaintenanceTeamsList } from "@/components/maintenance/maintenance-teams-list"

export default function TechniciansPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Maintenance" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Maintenance" }]} />
      <div className="space-y-8 p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <TechniciansList />
          </Suspense>
        </ErrorBoundary>
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <MaintenanceTeamsList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
