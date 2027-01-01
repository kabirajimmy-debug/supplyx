import { Suspense } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SupplierInvoicesList } from "@/components/finance/supplier-invoices-list"
import { BudgetVsActual } from "@/components/finance/budget-vs-actual"
import { LogisticsCostSection } from "@/components/reports/report-sections"

export default function FinancePage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Finance"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Finance" }]}
        actions={
          <Button render={<Link href="/dashboard/finance/invoices/new" />} nativeButton={false}>
            <Plus className="size-4" /> Record supplier invoice
          </Button>
        }
      />
      <div className="space-y-6 p-4 md:p-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Supplier invoices (accounts payable)</CardTitle>
          </CardHeader>
          <CardContent>
            <ErrorBoundary>
              <Suspense fallback={<TableSkeleton rows={3} />}>
                <SupplierInvoicesList />
              </Suspense>
            </ErrorBoundary>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Budget vs actual by category (this month)</CardTitle>
          </CardHeader>
          <CardContent>
            <ErrorBoundary>
              <Suspense fallback={<TableSkeleton rows={3} />}>
                <BudgetVsActual />
              </Suspense>
            </ErrorBoundary>
          </CardContent>
        </Card>

        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <LogisticsCostSection />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
