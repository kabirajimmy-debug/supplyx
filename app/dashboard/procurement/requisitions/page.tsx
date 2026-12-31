import { Suspense } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { RequisitionsList } from "@/components/procurement/requisitions-list"
import { Button } from "@/components/ui/button"

export default function RequisitionsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Procurement"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Procurement" }, { label: "Requisitions" }]}
        actions={
          <Button render={<Link href="/dashboard/procurement/requisitions/new" />} nativeButton={false}>
            <Plus className="size-4" /> New requisition
          </Button>
        }
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <RequisitionsList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
