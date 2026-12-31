import { PageHeader } from "@/components/dashboard/page-header"
import { SupplierForm } from "@/components/suppliers/supplier-form"

export default function NewSupplierPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="New supplier"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Suppliers", href: "/dashboard/suppliers" },
          { label: "New" },
        ]}
      />
      <div className="mx-auto w-full max-w-3xl p-4 md:p-6">
        <SupplierForm />
      </div>
    </div>
  )
}
