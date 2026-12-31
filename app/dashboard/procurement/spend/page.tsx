import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { SpendAnalysisView } from "@/components/procurement/spend-analysis-view"

export default function SpendAnalysisPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Procurement"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Procurement" }, { label: "Spend Analysis" }]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <SpendAnalysisView />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
