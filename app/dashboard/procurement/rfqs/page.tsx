import { Suspense } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { RfqsList } from "@/components/procurement/rfqs-list"
import { Button } from "@/components/ui/button"

export default function RfqsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Procurement"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Procurement" }, { label: "RFQs" }]}
        actions={
          <Button render={<Link href="/dashboard/procurement/rfqs/new" />} nativeButton={false}>
            <Plus className="size-4" /> New RFQ
          </Button>
        }
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <RfqsList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
