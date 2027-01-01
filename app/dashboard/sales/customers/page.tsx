import { Suspense } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { CustomersList } from "@/components/sales/customers-list"

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Customers"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Sales" }, { label: "Customers" }]}
        actions={
          <Button render={<Link href="/dashboard/sales/customers/new" />} nativeButton={false}>
            <Plus className="size-4" /> New customer
          </Button>
        }
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <CustomersList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
