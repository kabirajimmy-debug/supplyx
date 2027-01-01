import { Suspense } from "react"
import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { ContractForm } from "@/components/procurement/contract-form"

export default function NewContractPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="New contract"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Contracts", href: "/dashboard/contracts" },
          { label: "New" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <ContractForm />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
