import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { SupplyNetworkView } from "@/components/supply-network/supply-network-view"

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Supply Chain Map"
        description="Suppliers by tier, their sites, sub-supplier links, your warehouses and customers, and the trade lanes between them."
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Supply Chain Map" }]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <SupplyNetworkView />
        </ErrorBoundary>
      </div>
    </div>
  )
}
