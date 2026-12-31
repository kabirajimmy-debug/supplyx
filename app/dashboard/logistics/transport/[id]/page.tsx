import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { TransportJobDetail } from "@/components/logistics/transport-job-detail"

export default async function TransportJobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Transport Job"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Logistics", href: "/dashboard/logistics/shipments" },
          { label: "Transport Marketplace", href: "/dashboard/logistics/transport" },
          { label: "Detail" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <TransportJobDetail id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
