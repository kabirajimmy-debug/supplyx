import { Suspense } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { BomsList } from "@/components/manufacturing/boms-list"
import { Button } from "@/components/ui/button"

export default function BomsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Manufacturing"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Manufacturing" }, { label: "BOMs" }]}
        actions={
          <Button render={<Link href="/dashboard/manufacturing/boms/new" />} nativeButton={false}>
            <Plus className="size-4" /> New BOM
          </Button>
        }
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <BomsList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
