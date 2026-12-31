import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { MrpView } from "@/components/manufacturing/mrp-view"

export default function MrpPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Manufacturing"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Manufacturing" }, { label: "MRP" }]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <MrpView />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
