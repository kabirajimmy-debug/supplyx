import { Suspense } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { SalesInvoicesList } from "@/components/sales/sales-invoices-list"

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Sales Invoices"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Sales" }, { label: "Invoices" }]}
        actions={
          <Button render={<Link href="/dashboard/sales/invoices/new" />} nativeButton={false}>
            <Plus className="size-4" /> New invoice
          </Button>
        }
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <SalesInvoicesList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
