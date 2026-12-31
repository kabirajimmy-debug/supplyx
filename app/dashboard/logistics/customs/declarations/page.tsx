import { Suspense } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { CustomsDeclarationsList } from "@/components/logistics/customs/customs-declarations-list"
import { Button } from "@/components/ui/button"

export default function CustomsDeclarationsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Customs Declarations"
        description="Import, export and transit declarations — generate, validate, submit and track through to clearance."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Logistics", href: "/dashboard/logistics/shipments" },
          { label: "Customs Dashboard", href: "/dashboard/logistics/customs" },
          { label: "Declarations" },
        ]}
        actions={
          <Button render={<Link href="/dashboard/logistics/customs/declarations/new" />} nativeButton={false}>
            <Plus className="size-4" /> New Declaration
          </Button>
        }
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <CustomsDeclarationsList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
