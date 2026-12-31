import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { InspectionForm } from "@/components/quality/inspection-form"
import { InspectionsList } from "@/components/quality/inspections-list"
import { NonConformancesList } from "@/components/quality/non-conformances-list"

export default function QualityPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="Quality" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Quality" }]} />
      <div className="space-y-6 p-4 md:p-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Record an inspection</CardTitle>
          </CardHeader>
          <CardContent>
            <InspectionForm />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Inspections</CardTitle>
          </CardHeader>
          <CardContent>
            <ErrorBoundary>
              <Suspense fallback={<TableSkeleton rows={4} />}>
                <InspectionsList />
              </Suspense>
            </ErrorBoundary>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Non-conformances</CardTitle>
          </CardHeader>
          <CardContent>
            <ErrorBoundary>
              <Suspense fallback={<TableSkeleton rows={3} />}>
                <NonConformancesList />
              </Suspense>
            </ErrorBoundary>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
