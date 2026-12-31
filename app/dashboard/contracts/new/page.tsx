import { PageHeader } from "@/components/dashboard/page-header"
import { ContractForm } from "@/components/procurement/contract-form"

export default function NewContractPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="New contract"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Contracts", href: "/dashboard/contracts" },
          { label: "New" },
        ]}
      />
      <div className="mx-auto w-full max-w-3xl p-4 md:p-6">
        <ContractForm />
      </div>
    </div>
  )
}
