import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { StockValuationReport } from "@/components/warehouses/stock-valuation-report"

export default function StockValuationPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Stock Valuation"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Inventory", href: "/dashboard/inventory" }, { label: "Valuation" }]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <StockValuationReport />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
