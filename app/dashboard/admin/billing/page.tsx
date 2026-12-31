import { Suspense } from "react"

import Link from "next/link"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { BillingView } from "@/components/billing/billing-view"
import { Button } from "@/components/ui/button"

export default function BillingPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Billing"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Administration" }, { label: "Billing" }]}
        actions={
          <Button variant="outline" size="sm" render={<Link href="/dashboard/admin/users" />} nativeButton={false}>
            Users
          </Button>
        }
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <BillingView />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
