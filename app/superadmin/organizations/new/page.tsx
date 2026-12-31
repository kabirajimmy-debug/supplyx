import { PageHeader } from "@/components/dashboard/page-header"
import { CreateOrganizationForm } from "@/components/superadmin/create-organization-form"

export default function NewSuperAdminOrganizationPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="New organisation"
        breadcrumbs={[{ label: "Super Admin", href: "/superadmin" }, { label: "Organisations", href: "/superadmin/organizations" }, { label: "New" }]}
      />
      <div className="p-4 md:p-6">
        <CreateOrganizationForm />
      </div>
    </div>
  )
}
