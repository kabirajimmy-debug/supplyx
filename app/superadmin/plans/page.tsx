import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { SuperAdminPlansList } from "@/components/superadmin/superadmin-plans-list"

export default function SuperAdminPlansPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Subscription plans" breadcrumbs={[{ label: "Super Admin", href: "/superadmin" }, { label: "Plans" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <SuperAdminPlansList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
