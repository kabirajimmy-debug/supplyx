import { PageHeader } from "@/components/dashboard/page-header"
import { WarehouseForm } from "@/components/warehouses/warehouse-form"

export default function NewWarehousePage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="New warehouse"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Warehouses", href: "/dashboard/warehouses" },
          { label: "New" },
        ]}
      />
      <div className="mx-auto w-full max-w-4xl p-4 md:p-6">
        <WarehouseForm />
      </div>
    </div>
  )
}
