import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { SupplierInvoiceEdit } from "@/components/finance/supplier-invoice-edit"

export default async function EditSupplierInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Edit Supplier Invoice"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Finance", href: "/dashboard/finance" },
          { label: "Invoice", href: `/dashboard/finance/invoices/${id}` },
          { label: "Edit" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <SupplierInvoiceEdit id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
