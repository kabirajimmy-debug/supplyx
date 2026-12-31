import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { CarriersList } from "@/components/logistics/carriers-list"

export default function CarriersPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Carriers"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Logistics", href: "/dashboard/logistics/shipments" },
          { label: "Carriers" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <CarriersList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
