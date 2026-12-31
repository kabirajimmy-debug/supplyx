import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { SuperAdminOrganizationsTable } from "@/components/superadmin/superadmin-organizations-table"

export default function SuperAdminOrganizationsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Organisations" breadcrumbs={[{ label: "Super Admin", href: "/superadmin" }, { label: "Organisations" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <SuperAdminOrganizationsTable />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
