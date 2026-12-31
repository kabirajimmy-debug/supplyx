import { Suspense } from "react"
import { PageHeader } from "@/components/dashboard/page-header"
import { RfqForm } from "@/components/procurement/rfq-form"

export default function NewRfqPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="New RFQ"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "RFQs", href: "/dashboard/procurement/rfqs" },
          { label: "New" },
        ]}
      />
      <div className="mx-auto w-full max-w-4xl p-4 md:p-6">
        <Suspense>
          <RfqForm />
        </Suspense>
      </div>
    </div>
  )
}
