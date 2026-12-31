import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { SupplierEditForm } from "@/components/suppliers/supplier-edit-form"
import { Skeleton } from "@/components/ui/skeleton"

export default async function EditSupplierPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Edit supplier"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Suppliers", href: "/dashboard/suppliers" },
          { label: "Edit" },
        ]}
      />
      <div className="mx-auto w-full max-w-3xl p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <SupplierEditForm id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
