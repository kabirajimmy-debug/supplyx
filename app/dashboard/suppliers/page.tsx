import { Suspense } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { SuppliersTable } from "@/components/suppliers/suppliers-table"
import { SuppliersDashboard } from "@/components/suppliers/suppliers-dashboard"
import { Button } from "@/components/ui/button"

export default function SuppliersPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Suppliers"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Suppliers" }]}
        actions={
          <Button render={<Link href="/dashboard/suppliers/new" />} nativeButton={false}>
            <Plus className="size-4" /> New supplier
          </Button>
        }
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton rows={2} />}>
            <SuppliersDashboard />
          </Suspense>
        </ErrorBoundary>
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <SuppliersTable />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
