import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { CompanyProfileView } from "@/components/trading-community/company-profile-view"

export default async function CompanyDirectoryDetailPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Company Profile"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Trading Community", href: "/dashboard/trading-community" },
          { label: "Discover Companies", href: "/dashboard/trading-community/directory" },
          { label: "Company Profile" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <CompanyProfileView orgId={orgId} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
