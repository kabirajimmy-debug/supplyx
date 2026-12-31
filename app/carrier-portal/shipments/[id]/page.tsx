import { Suspense } from "react"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { CarrierShipmentDetail } from "@/components/carrier-portal/carrier-shipment-detail"

export default async function CarrierPortalShipmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="p-4 md:p-6">
      <Link href="/carrier-portal" className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Back to shipments
      </Link>
      <ErrorBoundary>
        <Suspense fallback={<TableSkeleton />}>
          <CarrierShipmentDetail id={id} />
        </Suspense>
      </ErrorBoundary>
    </div>
  )
}
