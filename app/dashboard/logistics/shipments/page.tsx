import { Suspense } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { ShipmentsList } from "@/components/logistics/shipments-list"
import { Button } from "@/components/ui/button"

export default function ShipmentsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Shipments"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Logistics" }, { label: "Shipments" }]}
        actions={
          <div className="flex gap-2">
            <Button variant="outline" render={<Link href="/dashboard/logistics/carriers" />} nativeButton={false}>
              Carriers
            </Button>
            <Button variant="outline" render={<Link href="/dashboard/logistics/transport" />} nativeButton={false}>
              Transport Marketplace
            </Button>
            <Button render={<Link href="/dashboard/logistics/shipments/new" />} nativeButton={false}>
              <Plus className="size-4" /> New shipment
            </Button>
          </div>
        }
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <ShipmentsList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
