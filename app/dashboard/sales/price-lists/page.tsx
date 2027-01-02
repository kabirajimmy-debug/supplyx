import { Suspense } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"
import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { PriceListsList } from "@/components/sales/price-lists-list"

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Price Lists"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Sales", href: "/dashboard/sales" }, { label: "Price lists" }]}
        actions={
          <Button render={<Link href="/dashboard/sales/price-lists/new" />} nativeButton={false}>
            <Plus className="size-4" /> New price list
          </Button>
        }
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <PriceListsList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
