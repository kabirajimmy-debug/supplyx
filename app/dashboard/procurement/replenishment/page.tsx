import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { ReplenishmentAdvisor } from "@/components/ai/replenishment-advisor"

export default function ReplenishmentPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Replenishment Advisor"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Procurement", href: "/dashboard/procurement/requisitions" },
          { label: "Replenishment Advisor" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <ReplenishmentAdvisor />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
