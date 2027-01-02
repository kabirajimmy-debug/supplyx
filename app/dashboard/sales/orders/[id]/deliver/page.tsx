import { Suspense } from "react"
import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { DeliveryForm } from "@/components/sales/delivery-form"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="New delivery note"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Sales Orders", href: "/dashboard/sales/orders" }, { label: "Order", href: `/dashboard/sales/orders/${id}` }, { label: "Deliver" }]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <DeliveryForm orderId={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
