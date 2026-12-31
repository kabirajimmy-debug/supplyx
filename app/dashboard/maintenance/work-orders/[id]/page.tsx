import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { WorkOrderDetail } from "@/components/maintenance/work-order-detail"

export default async function WorkOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Work Order"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Maintenance", href: "/dashboard/maintenance/work-orders" },
          { label: "Work Orders", href: "/dashboard/maintenance/work-orders" },
          { label: "Detail" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <WorkOrderDetail id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
