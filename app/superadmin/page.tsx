import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { SuperAdminOverview } from "@/components/superadmin/superadmin-overview"

export default function SuperAdminOverviewPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Platform overview" description="Real-time visibility across every organisation on Global Supply Chain Cloud." />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton rows={3} />}>
            <SuperAdminOverview />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
