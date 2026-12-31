import { PageHeader } from "@/components/dashboard/page-header"
import { RequisitionForm } from "@/components/procurement/requisition-form"

export default function NewRequisitionPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="New requisition"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Requisitions", href: "/dashboard/procurement/requisitions" },
          { label: "New" },
        ]}
      />
      <div className="mx-auto w-full max-w-4xl p-4 md:p-6">
        <RequisitionForm />
      </div>
    </div>
  )
}
