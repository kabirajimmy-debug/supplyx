import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { SupplierInvoiceForm } from "@/components/finance/supplier-invoice-form"

export default function NewSupplierInvoicePage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Record Supplier Invoice"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Finance", href: "/dashboard/finance" }, { label: "New invoice" }]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <SupplierInvoiceForm />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
