import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { PoEdit } from "@/components/procurement/po-edit"

export default async function EditPurchaseOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Edit Purchase Order"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Purchase Orders", href: "/dashboard/procurement/purchase-orders" },
          { label: "Detail", href: `/dashboard/procurement/purchase-orders/${id}` },
          { label: "Edit" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <PoEdit id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
