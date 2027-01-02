import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { GoodsInInspection } from "@/components/warehouses/goods-in-inspection"

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Goods-in Inspection" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Inventory", href: "/dashboard/inventory" }, { label: "Goods-in inspection" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <GoodsInInspection />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
