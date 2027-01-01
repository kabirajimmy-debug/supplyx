import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { ContractEdit } from "@/components/procurement/contract-edit"

export default async function EditContractPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Edit Contract"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Contracts", href: "/dashboard/contracts" },
          { label: "Detail", href: `/dashboard/contracts/${id}` },
          { label: "Edit" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <ContractEdit id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
