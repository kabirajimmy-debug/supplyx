import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { SuperAdminAuditList } from "@/components/superadmin/superadmin-audit-list"

export default function SuperAdminAuditPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Platform audit log" description="Every recorded action across every organisation, most recent first." />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <SuperAdminAuditList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
