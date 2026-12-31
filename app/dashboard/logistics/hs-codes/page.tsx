import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { HsCodeManagement } from "@/components/logistics/hs-code-management"

export default function HsCodesPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="HS Code Management"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Logistics", href: "/dashboard/logistics/shipments" },
          { label: "HS Codes" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <HsCodeManagement />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
