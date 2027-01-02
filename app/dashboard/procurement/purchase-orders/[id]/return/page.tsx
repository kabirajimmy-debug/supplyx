import { Suspense } from "react"
import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { SupplierReturnForm } from "@/components/procurement/supplier-return-form"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Return to supplier" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Purchase Orders", href: "/dashboard/procurement/purchase-orders" }, { label: "PO", href: `/dashboard/procurement/purchase-orders/${id}` }, { label: "Return" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <SupplierReturnForm poId={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
