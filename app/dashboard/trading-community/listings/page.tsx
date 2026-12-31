import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { ListingsManager } from "@/components/trading-community/listings-manager"

export default function TradingCommunityListingsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="My Marketplace Listings"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Trading Community", href: "/dashboard/trading-community" },
          { label: "My Marketplace Listings" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <ListingsManager />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
