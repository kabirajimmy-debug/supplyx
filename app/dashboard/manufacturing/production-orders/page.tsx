import { Suspense } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { ProductionOrdersList } from "@/components/manufacturing/production-orders-list"
import { Button } from "@/components/ui/button"

export default function ProductionOrdersPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Manufacturing"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Manufacturing" }, { label: "Production Orders" }]}
        actions={
          <Button render={<Link href="/dashboard/manufacturing/production-orders/new" />} nativeButton={false}>
            <Plus className="size-4" /> New production order
          </Button>
        }
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <ProductionOrdersList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
