import { Suspense } from "react"
import { PageHeader } from "@/components/dashboard/page-header"
import { CustomsDeclarationForm } from "@/components/logistics/customs/customs-declaration-form"

export default function NewCustomsDeclarationPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="New Customs Declaration"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Declarations", href: "/dashboard/logistics/customs/declarations" },
          { label: "New" },
        ]}
      />
      <div className="mx-auto w-full max-w-5xl p-4 md:p-6">
        <Suspense>
          <CustomsDeclarationForm />
        </Suspense>
      </div>
    </div>
  )
}
