import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { ProductionOrderDetail } from "@/components/manufacturing/production-order-detail"
import { Skeleton } from "@/components/ui/skeleton"

export default async function ProductionOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Production Order"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Production Orders", href: "/dashboard/manufacturing/production-orders" },
          { label: "Detail" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <ProductionOrderDetail id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
