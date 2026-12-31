import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { DocumentsRepository } from "@/components/documents/documents-repository"

export default function DocumentsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Documents" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Documents" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <DocumentsRepository />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
