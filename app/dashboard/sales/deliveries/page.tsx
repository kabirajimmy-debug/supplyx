import { Suspense } from "react"
import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { DeliveriesList } from "@/components/sales/deliveries-list"

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Deliveries" description="Goods dispatched to customers, with proof of delivery." breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Sales" }, { label: "Deliveries" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <DeliveriesList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
