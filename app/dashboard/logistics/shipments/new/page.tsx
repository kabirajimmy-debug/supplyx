import { PageHeader } from "@/components/dashboard/page-header"
import { ShipmentForm } from "@/components/logistics/shipment-form"

export default function NewShipmentPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="New shipment"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Shipments", href: "/dashboard/logistics/shipments" },
          { label: "New" },
        ]}
      />
      <div className="mx-auto w-full max-w-3xl p-4 md:p-6">
        <ShipmentForm />
      </div>
    </div>
  )
}
