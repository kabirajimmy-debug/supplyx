import { Suspense } from "react"
import Link from "next/link"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { AdvisorPanel } from "@/components/ai/advisor-panel"
import { ConversationHistoryList } from "@/components/ai/conversation-history-list"
import { Button } from "@/components/ui/button"

export default function AdvisorPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="SupplyX AI"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "SupplyX AI" }]}
        actions={
          <Button
            variant="outline"
            size="sm"
            render={<Link href="/dashboard/procurement/replenishment" />}
            nativeButton={false}
          >
            Replenishment Advisor
          </Button>
        }
      />
      <div className="max-w-2xl space-y-6 p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <AdvisorPanel />
          </Suspense>
        </ErrorBoundary>
        <ErrorBoundary>
          <ConversationHistoryList />
        </ErrorBoundary>
      </div>
    </div>
  )
}
