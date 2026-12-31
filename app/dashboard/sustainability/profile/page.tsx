import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { SustainabilityProfileForm } from "@/components/sustainability/sustainability-profile-form"

export default function SustainabilityProfilePage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Sustainability Profile"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Sustainability" }, { label: "Profile" }]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <SustainabilityProfileForm />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
