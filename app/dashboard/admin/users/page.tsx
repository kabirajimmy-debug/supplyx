import { Suspense } from "react"
import Link from "next/link"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { AdminUsersList } from "@/components/dashboard/admin-users-list"
import { Button } from "@/components/ui/button"

export default function AdminUsersPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Users"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Administration" }, { label: "Users" }]}
        actions={
          <>
            <Button variant="outline" size="sm" render={<Link href="/dashboard/admin/company" />} nativeButton={false}>
              Company Profile
            </Button>
            <Button variant="outline" size="sm" render={<Link href="/dashboard/admin/billing" />} nativeButton={false}>
              Billing
            </Button>
          </>
        }
      />
      <div className="p-4 md:p-6">
        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton />}>
            <AdminUsersList />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  )
}
