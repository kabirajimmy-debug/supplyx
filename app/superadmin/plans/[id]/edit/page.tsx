import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { PlanEditForm } from "@/components/superadmin/plan-edit-form"
import { Skeleton } from "@/components/ui/skeleton"

export default async function EditSuperAdminPlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Edit subscription plan"
        breadcrumbs={[{ label: "Super Admin", href: "/superadmin" }, { label: "Plans", href: "/superadmin/plans" }, { label: "Edit" }]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <PlanEditForm id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
