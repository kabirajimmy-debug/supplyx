import { Suspense } from "react"
import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { EditPriceList } from "@/components/sales/price-lists-list"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Price list" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Price lists", href: "/dashboard/sales/price-lists" }, { label: "Edit" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <EditPriceList id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
