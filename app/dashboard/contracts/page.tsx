import { Suspense } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { ContractsList } from "@/components/procurement/contracts-list"
import { Button } from "@/components/ui/button"

export default function ContractsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Contracts"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Contracts" }]}
        actions={
          <Button render={<Link href="/dashboard/contracts/new" />} nativeButton={false}>
            <Plus className="size-4" /> New contract
          </Button>
        }
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <ContractsList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
