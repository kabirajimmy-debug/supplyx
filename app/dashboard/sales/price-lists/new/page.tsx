import { Suspense } from "react"
import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { NewPriceList } from "@/components/sales/price-lists-list"

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="New price list" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Price lists", href: "/dashboard/sales/price-lists" }, { label: "New" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <NewPriceList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
