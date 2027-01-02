import { Suspense } from "react"
import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { SupplierReturnDetailView } from "@/components/procurement/supplier-return-detail"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Return to supplier" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Supplier Returns", href: "/dashboard/procurement/returns" }, { label: "Return" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <SupplierReturnDetailView id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
