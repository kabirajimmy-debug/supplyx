import { Suspense } from "react"
import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { DeliveryDetailView } from "@/components/sales/delivery-detail"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Delivery Note" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Deliveries", href: "/dashboard/sales/deliveries" }, { label: "Detail" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <DeliveryDetailView id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
