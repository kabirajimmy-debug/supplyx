import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { PoForm } from "@/components/procurement/po-form"

export default function NewPurchaseOrderPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="New Purchase Order"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Purchase Orders", href: "/dashboard/procurement/purchase-orders" },
          { label: "New" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <PoForm />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
