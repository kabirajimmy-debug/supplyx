import { Suspense } from "react"
import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { SupplierReturnsList } from "@/components/procurement/supplier-returns-list"

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Supplier Returns" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Procurement", href: "/dashboard/procurement" }, { label: "Supplier Returns" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <SupplierReturnsList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
