import Link from "next/link"
import { Plus } from "lucide-react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { ManufacturingDashboard } from "@/components/manufacturing/manufacturing-dashboard"
import { Button } from "@/components/ui/button"

export default function ManufacturingOverviewPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Manufacturing"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Manufacturing" }]}
        actions={
          <Button render={<Link href="/dashboard/manufacturing/production-orders/new" />} nativeButton={false}>
            <Plus className="size-4" /> New production order
          </Button>
        }
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <ManufacturingDashboard />
        </ErrorBoundary>
      </div>
    </div>
  )
}
