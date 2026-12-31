import { Suspense } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { ProductsTable } from "@/components/products/products-table"
import { Button } from "@/components/ui/button"

export default function ProductsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Products"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Products" }]}
        actions={
          <Button render={<Link href="/dashboard/products/new" />} nativeButton={false}>
            <Plus className="size-4" /> New product
          </Button>
        }
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <ProductsTable />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
