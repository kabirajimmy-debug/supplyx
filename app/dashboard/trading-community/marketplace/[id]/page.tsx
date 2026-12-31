import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { MarketplaceListingView } from "@/components/trading-community/marketplace-listing-view"

export default async function MarketplaceListingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Listing"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Trading Community", href: "/dashboard/trading-community" },
          { label: "Product Marketplace", href: "/dashboard/trading-community/marketplace" },
          { label: "Listing" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <MarketplaceListingView id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
