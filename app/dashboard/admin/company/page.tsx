import { Suspense } from "react"
import Link from "next/link"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { CompanyProfileForm } from "@/components/dashboard/company-profile-form"
import { DataExportCard } from "@/components/admin/data-export-card"
import { Button } from "@/components/ui/button"

export default function AdminCompanyPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Company Profile"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Administration" }, { label: "Company Profile" }]}
        actions={
          <Button variant="outline" size="sm" render={<Link href="/dashboard/admin/users" />} nativeButton={false}>
            Users
          </Button>
        }
      />
      <div className="space-y-6 p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <CompanyProfileForm />
          </Suspense>
        </ErrorBoundary>
        <DataExportCard />
      </div>
    </div>
  )
}
