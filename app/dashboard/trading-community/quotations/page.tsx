import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { MyQuotations } from "@/components/trading-community/my-quotations"

export default function TradingCommunityQuotationsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="My Quotations"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Trading Community", href: "/dashboard/trading-community" },
          { label: "My Quotations" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <MyQuotations />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
