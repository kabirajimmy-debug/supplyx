import { PageHeader } from "@/components/dashboard/page-header"
import { BomForm } from "@/components/manufacturing/bom-form"

export default function NewBomPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="New BOM"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "BOMs", href: "/dashboard/manufacturing/boms" },
          { label: "New" },
        ]}
      />
      <div className="mx-auto w-full max-w-3xl p-4 md:p-6">
        <BomForm />
      </div>
    </div>
  )
}
