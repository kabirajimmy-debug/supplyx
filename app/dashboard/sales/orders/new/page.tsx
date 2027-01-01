import { Suspense } from "react"
import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { SalesOrderForm } from "@/components/sales/sales-order-form"

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="New Sales Order"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Sales Orders", href: "/dashboard/sales/orders" }, { label: "New" }]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <SalesOrderForm />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
