import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { RoutingsList } from "@/components/manufacturing/routings-list"

export default function RoutingsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Routings"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Manufacturing", href: "/dashboard/manufacturing/production-orders" },
          { label: "Routings" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <RoutingsList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
