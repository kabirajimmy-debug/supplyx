import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { CustomsDashboard } from "@/components/logistics/customs-dashboard"

export default function CustomsDashboardPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Customs Dashboard"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Logistics", href: "/dashboard/logistics/shipments" },
          { label: "Customs Dashboard" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <CustomsDashboard />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
