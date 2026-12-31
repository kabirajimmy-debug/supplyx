import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { ApiDevelopers } from "@/components/admin/api-developers"

export const metadata = { title: "API & Developers" }

export default function AdminApiPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="API & Developers"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Administration" }, { label: "API & Developers" }]}
      />
      <div className="mx-auto w-full max-w-4xl p-4 md:p-6">
        <ErrorBoundary>
          <ApiDevelopers />
        </ErrorBoundary>
      </div>
    </div>
  )
}
