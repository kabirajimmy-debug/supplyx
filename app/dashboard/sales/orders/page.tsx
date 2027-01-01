import { Suspense } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { SalesOrdersList } from "@/components/sales/sales-orders-list"

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Sales Orders"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Sales" }, { label: "Sales Orders" }]}
        actions={
          <Button render={<Link href="/dashboard/sales/orders/new" />} nativeButton={false}>
            <Plus className="size-4" /> New sales order
          </Button>
        }
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <SalesOrdersList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
