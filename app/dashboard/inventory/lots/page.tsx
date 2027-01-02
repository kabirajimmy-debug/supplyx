import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { LotsReport } from "@/components/warehouses/lots-report"

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Lots & Expiry" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Inventory", href: "/dashboard/inventory" }, { label: "Lots & expiry" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <LotsReport />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
