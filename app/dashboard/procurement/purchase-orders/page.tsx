import { Suspense } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { PurchaseOrdersList } from "@/components/procurement/purchase-orders-list"

export default function PurchaseOrdersPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Procurement"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Procurement" }, { label: "Purchase Orders" }]}
        actions={
          <Button render={<Link href="/dashboard/procurement/purchase-orders/new" />} nativeButton={false}>
            <Plus className="size-4" /> New purchase order
          </Button>
        }
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <PurchaseOrdersList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
