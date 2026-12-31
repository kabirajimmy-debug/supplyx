import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { TradingCommunityDashboard } from "@/components/trading-community/trading-community-dashboard"

export default function TradingCommunityPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Trading Community" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Trading Community" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <TradingCommunityDashboard />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
