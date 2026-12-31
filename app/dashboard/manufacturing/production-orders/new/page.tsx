import { PageHeader } from "@/components/dashboard/page-header"
import { ProductionOrderForm } from "@/components/manufacturing/production-order-form"

export default function NewProductionOrderPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="New production order"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Production Orders", href: "/dashboard/manufacturing/production-orders" },
          { label: "New" },
        ]}
      />
      <div className="mx-auto w-full max-w-2xl p-4 md:p-6">
        <ProductionOrderForm />
      </div>
    </div>
  )
}
