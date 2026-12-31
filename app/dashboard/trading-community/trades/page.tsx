import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { TradesList } from "@/components/trading-community/trades-list"

export default function TradingCommunityTradesPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Trade Rooms"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Trading Community", href: "/dashboard/trading-community" },
          { label: "Trade Rooms" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <TradesList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
