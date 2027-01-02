import { Suspense } from "react"
import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { DemandForecast } from "@/components/warehouses/demand-forecast"

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Demand Forecast" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Inventory", href: "/dashboard/inventory" }, { label: "Demand forecast" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <DemandForecast />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
