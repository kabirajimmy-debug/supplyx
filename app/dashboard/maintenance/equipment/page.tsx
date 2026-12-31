import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EquipmentForm } from "@/components/maintenance/equipment-form"
import { EquipmentList } from "@/components/maintenance/equipment-list"

export default function EquipmentPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Maintenance"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Maintenance" }, { label: "Equipment" }]}
      />
      <div className="space-y-6 p-4 md:p-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add equipment</CardTitle>
          </CardHeader>
          <CardContent>
            <EquipmentForm />
          </CardContent>
        </Card>
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <EquipmentList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
