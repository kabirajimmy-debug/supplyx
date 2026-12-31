import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { GeneratePoFromQuote } from "@/components/procurement/generate-po-from-quote"

export default function NewFromQuotePage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Generate Purchase Order"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Purchase Orders", href: "/dashboard/procurement/purchase-orders" },
          { label: "New" },
        ]}
      />
      <div className="mx-auto w-full max-w-2xl p-4 md:p-6">
        <Suspense>
          <GeneratePoFromQuote />
        </Suspense>
      </div>
    </div>
  )
}
