import { Suspense } from "react"
import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { SalesOrderEdit } from "@/components/sales/sales-edit"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Edit Sales Order"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Sales Orders", href: "/dashboard/sales/orders" }, { label: "Edit" }]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <SalesOrderEdit id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
