import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { EquipmentDetail } from "@/components/maintenance/equipment-detail"
import { Skeleton } from "@/components/ui/skeleton"

export default async function EquipmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Equipment"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Equipment", href: "/dashboard/maintenance/equipment" },
          { label: "Detail" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <EquipmentDetail id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
