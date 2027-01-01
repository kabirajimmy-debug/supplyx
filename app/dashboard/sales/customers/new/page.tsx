import { Suspense } from "react"
import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { CustomerForm } from "@/components/sales/customer-form"

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="New Customer"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Customers", href: "/dashboard/sales/customers" }, { label: "New" }]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <CustomerForm />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
