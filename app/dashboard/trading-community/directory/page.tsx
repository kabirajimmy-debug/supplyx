import { Suspense } from "react"
import Link from "next/link"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { CompanyDirectory } from "@/components/trading-community/company-directory"
import { Button } from "@/components/ui/button"

export default function TradingCommunityDirectoryPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Discover Companies"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Trading Community", href: "/dashboard/trading-community" },
          { label: "Discover Companies" },
        ]}
        actions={
          <Button variant="outline" size="sm" render={<Link href="/dashboard/trading-community/profile" />} nativeButton={false}>
            My Trading Profile
          </Button>
        }
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <CompanyDirectory />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
