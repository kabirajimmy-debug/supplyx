import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { CarrierEditForm } from "@/components/logistics/carrier-edit-form"

export default async function EditCarrierPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Edit Carrier"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Logistics", href: "/dashboard/logistics/shipments" },
          { label: "Carriers", href: "/dashboard/logistics/carriers" },
          { label: "Edit" },
        ]}
      />
      <div className="mx-auto w-full max-w-4xl p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <CarrierEditForm id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
