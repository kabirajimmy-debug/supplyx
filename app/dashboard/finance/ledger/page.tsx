import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { GeneralLedger } from "@/components/finance/general-ledger"

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader title="General Ledger" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Finance", href: "/dashboard/finance" }, { label: "General ledger" }]} />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <GeneralLedger />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
