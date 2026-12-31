import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { TradingProfileForm } from "@/components/trading-community/trading-profile-form"

export default function TradingCommunityProfilePage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Trading Profile"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Trading Community", href: "/dashboard/trading-community" },
          { label: "Trading Profile" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <TradingProfileForm />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
