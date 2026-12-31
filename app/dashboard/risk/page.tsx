import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { RiskRegisterView } from "@/components/risk/risk-register-view"

export default function RiskPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Risk Register" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Risk" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <RiskRegisterView />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
