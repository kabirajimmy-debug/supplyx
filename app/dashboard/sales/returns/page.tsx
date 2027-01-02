import { Suspense } from "react"
import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { CustomerReturnsList } from "@/components/sales/customer-returns-list"

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Customer Returns" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Sales", href: "/dashboard/sales" }, { label: "Customer Returns" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <CustomerReturnsList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
