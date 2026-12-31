import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { SuperAdminTradingCommunity } from "@/components/superadmin/superadmin-trading-community"

export default function SuperAdminTradingCommunityPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Trading Community" breadcrumbs={[{ label: "Super Admin", href: "/superadmin" }, { label: "Trading Community" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <SuperAdminTradingCommunity />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
