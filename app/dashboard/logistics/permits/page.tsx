import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { PermitsManagement } from "@/components/logistics/permits-management"

export default function PermitsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Permits & Licenses"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Logistics", href: "/dashboard/logistics/shipments" },
          { label: "Permits & Licenses" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <PermitsManagement />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
