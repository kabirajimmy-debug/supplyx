import { Suspense } from "react"
import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { CustomerEdit } from "@/components/sales/sales-edit"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Edit Customer"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Customers", href: "/dashboard/sales/customers" }, { label: "Edit" }]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <CustomerEdit id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
