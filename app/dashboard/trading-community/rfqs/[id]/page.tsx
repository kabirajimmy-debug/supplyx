import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { CommunityRfqDetail } from "@/components/trading-community/community-rfq-detail"

export default async function CommunityRfqDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Community RFQ"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Trading Community", href: "/dashboard/trading-community" },
          { label: "Community RFQs", href: "/dashboard/trading-community/rfqs" },
          { label: "RFQ" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <CommunityRfqDetail id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
