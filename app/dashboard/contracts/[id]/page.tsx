import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { ContractDetailView } from "@/components/procurement/contract-detail"

export default async function ContractPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Contract"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Contracts", href: "/dashboard/contracts" }, { label: "Detail" }]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <ContractDetailView id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
