import { Suspense } from "react"
import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { SalesInvoiceForm } from "@/components/sales/sales-invoice-form"

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="New Invoice"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Invoices", href: "/dashboard/sales/invoices" }, { label: "New" }]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <SalesInvoiceForm />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
