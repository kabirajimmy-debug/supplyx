import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { SuperAdminUsersTable } from "@/components/superadmin/superadmin-users-table"

export default function SuperAdminUsersPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Platform users" description="Every user across every organisation on the platform." />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <SuperAdminUsersTable />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
