import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"
import { CustomsDeclarationEditForm } from "@/components/logistics/customs/customs-declaration-edit-form"

export default async function EditCustomsDeclarationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Edit Customs Declaration"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Declarations", href: "/dashboard/logistics/customs/declarations" },
          { label: "Edit" },
        ]}
      />
      <div className="mx-auto w-full max-w-5xl p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <CustomsDeclarationEditForm id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
