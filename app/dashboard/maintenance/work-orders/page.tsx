import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { WorkOrderForm } from "@/components/maintenance/work-order-form"
import { WorkOrdersList } from "@/components/maintenance/work-orders-list"

export default function WorkOrdersPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Maintenance"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Maintenance" }, { label: "Work Orders" }]}
      />
      <div className="space-y-6 p-4 md:p-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Create work order</CardTitle>
          </CardHeader>
          <CardContent>
            <WorkOrderForm />
          </CardContent>
        </Card>
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <WorkOrdersList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
