import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import {
  SpendByCategorySection,
  InventoryTurnoverSection,
  SupplierPerformanceSection,
  LogisticsCostSection,
  MaintenanceCostSection,
} from "@/components/reports/report-sections"

export default function ReportsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Reports" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Reports" }]} />
      <div className="space-y-6 p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <SpendByCategorySection />
          </Suspense>
        </ErrorBoundary>
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <SupplierPerformanceSection />
          </Suspense>
        </ErrorBoundary>
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <InventoryTurnoverSection />
          </Suspense>
        </ErrorBoundary>
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <LogisticsCostSection />
          </Suspense>
        </ErrorBoundary>
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <MaintenanceCostSection />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
