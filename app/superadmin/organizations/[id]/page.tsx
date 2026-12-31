import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { SuperAdminOrganizationDetail } from "@/components/superadmin/superadmin-organization-detail"

export default async function SuperAdminOrganizationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Organisation detail"
        breadcrumbs={[{ label: "Super Admin", href: "/superadmin" }, { label: "Organisations", href: "/superadmin/organizations" }, { label: "Detail" }]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <SuperAdminOrganizationDetail id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
