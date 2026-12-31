import { Suspense } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { WarehousesList } from "@/components/warehouses/warehouses-list"
import { Button } from "@/components/ui/button"

export default function WarehousesPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Warehouses"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Warehouses" }]}
        actions={
          <Button render={<Link href="/dashboard/warehouses/new" />} nativeButton={false}>
            <Plus className="size-4" /> New warehouse
          </Button>
        }
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <WarehousesList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
