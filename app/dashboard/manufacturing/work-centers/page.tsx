import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { WorkCentersManagement } from "@/components/manufacturing/work-centers-management"

export default function WorkCentersPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Work Centers"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Manufacturing", href: "/dashboard/manufacturing/production-orders" },
          { label: "Work Centers" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <WorkCentersManagement />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
