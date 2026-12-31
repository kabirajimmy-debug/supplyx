import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { ProductEditForm } from "@/components/products/product-edit-form"
import { Skeleton } from "@/components/ui/skeleton"

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Edit product"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Products", href: "/dashboard/products" },
          { label: "Edit" },
        ]}
      />
      <div className="mx-auto w-full max-w-3xl p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <ProductEditForm id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
