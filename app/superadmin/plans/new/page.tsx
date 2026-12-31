import { PageHeader } from "@/components/dashboard/page-header"
import { PlanForm } from "@/components/superadmin/plan-form"

export default function NewSuperAdminPlanPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="New subscription plan"
        breadcrumbs={[{ label: "Super Admin", href: "/superadmin" }, { label: "Plans", href: "/superadmin/plans" }, { label: "New" }]}
      />
      <div className="p-4 md:p-6">
        <PlanForm />
      </div>
    </div>
  )
}
