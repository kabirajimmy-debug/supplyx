import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { IntegrationsSettings } from "@/components/dashboard/integrations-settings"

export default function AdminIntegrationsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Integrations"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Administration" }, { label: "Integrations" }]}
      />
      <div className="mx-auto w-full max-w-3xl p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <IntegrationsSettings />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
