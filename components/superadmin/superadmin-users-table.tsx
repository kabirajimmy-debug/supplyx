"use client"

import { toast } from "sonner"
import { Users } from "lucide-react"

import { useSuperAdminUsers, useUpdateSuperAdminUserStatus } from "@/hooks/use-superadmin-users"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/empty-state"
import { ApiError } from "@/lib/api-client"

export function SuperAdminUsersTable() {
  const { data } = useSuperAdminUsers()
  const updateStatusMutation = useUpdateSuperAdminUserStatus()

  if (data.users.length === 0) {
    return <EmptyState icon={Users} title="No platform users yet" description="Users appear here once organisations are provisioned." />
  }

  async function toggleStatus(id: string, currentStatus: string) {
    const next = currentStatus === "active" ? "suspended" : "active"
    try {
      await updateStatusMutation.mutateAsync({ id, status: next })
      toast.success(`User ${next}`)
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Couldn't update user")
    }
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/40 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <th className="px-4 py-3">Name</th>
            <th className="px-4 py-3">Email</th>
            <th className="px-4 py-3">Organisation</th>
            <th className="px-4 py-3">Role</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Created</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody>
          {data.users.map((u) => (
            <tr key={u.id} className="border-b border-border last:border-0 hover:bg-muted/20">
              <td className="px-4 py-3 font-medium text-ink">
                {u.name} {u.isSuperAdmin && <StatusBadge label="Super Admin" tone="special" className="ml-1.5" />}
              </td>
              <td className="px-4 py-3 text-ink-muted">{u.email}</td>
              <td className="px-4 py-3 text-ink-muted">{u.org?.name ?? "—"}</td>
              <td className="px-4 py-3 text-ink-muted">{u.role?.name ?? "—"}</td>
              <td className="px-4 py-3">
                <StatusBadge label={u.status} tone={u.status === "active" ? "success" : u.status === "suspended" ? "danger" : "faint"} />
              </td>
              <td className="px-4 py-3 text-ink-muted">{new Date(u.createdAt).toLocaleDateString()}</td>
              <td className="px-4 py-3 text-right">
                <Button variant="outline" size="sm" onClick={() => toggleStatus(u.id, u.status)} disabled={updateStatusMutation.isPending}>
                  {u.status === "active" ? "Suspend" : "Activate"}
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
