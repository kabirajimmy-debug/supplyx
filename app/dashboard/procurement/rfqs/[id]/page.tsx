import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { RfqDetail } from "@/components/procurement/rfq-detail"
import { Skeleton } from "@/components/ui/skeleton"

export default async function RfqDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="RFQ"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "RFQs", href: "/dashboard/procurement/rfqs" },
          { label: "Detail" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <RfqDetail id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
