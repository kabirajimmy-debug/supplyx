import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { RequisitionDetail } from "@/components/procurement/requisition-detail"
import { Skeleton } from "@/components/ui/skeleton"

export default async function RequisitionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Requisition"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Requisitions", href: "/dashboard/procurement/requisitions" },
          { label: "Detail" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <RequisitionDetail id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
