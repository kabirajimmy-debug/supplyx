import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { AdminRolesList } from "@/components/dashboard/admin-roles-list"

export default function AdminRolesPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Roles"
        description="System roles come pre-configured; create custom roles for finer-grained access."
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Administration" }, { label: "Roles" }]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <AdminRolesList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
