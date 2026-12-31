import { Suspense } from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { CustomsDeclarationDetail } from "@/components/logistics/customs/customs-declaration-detail"
import { Skeleton } from "@/components/ui/skeleton"

export default async function CustomsDeclarationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Customs Declaration"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Declarations", href: "/dashboard/logistics/customs/declarations" },
          { label: "Detail" },
        ]}
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <CustomsDeclarationDetail id={id} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
