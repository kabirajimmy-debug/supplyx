import { PageHeader } from "@/components/dashboard/page-header"
import { CarrierForm } from "@/components/logistics/carrier-form"

export default function NewCarrierPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="New Carrier"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Logistics", href: "/dashboard/logistics/shipments" },
          { label: "Carriers", href: "/dashboard/logistics/carriers" },
          { label: "New" },
        ]}
      />
      <div className="mx-auto w-full max-w-4xl p-4 md:p-6">
        <CarrierForm />
      </div>
    </div>
  )
}
