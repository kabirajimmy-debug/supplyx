import { PageHeader } from "@/components/dashboard/page-header"
import { RoutingForm } from "@/components/manufacturing/routing-form"

export default function NewRoutingPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="New routing"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Manufacturing", href: "/dashboard/manufacturing/production-orders" },
          { label: "Routings", href: "/dashboard/manufacturing/routings" },
          { label: "New" },
        ]}
      />
      <div className="mx-auto w-full max-w-3xl p-4 md:p-6">
        <RoutingForm />
      </div>
    </div>
  )
}
