import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { ShipmentDetail } from "@/components/logistics/shipment-detail"
import { Skeleton } from "@/components/ui/skeleton"

export default async function ShipmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Shipment"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Shipments", href: "/dashboard/logistics/shipments" },
          { label: "Detail" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <ShipmentDetail id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
