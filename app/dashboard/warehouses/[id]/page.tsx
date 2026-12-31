import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { WarehouseDetail } from "@/components/warehouses/warehouse-detail"
import { Skeleton } from "@/components/ui/skeleton"

export default async function WarehouseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Warehouse"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Warehouses", href: "/dashboard/warehouses" },
          { label: "Detail" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <WarehouseDetail id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
