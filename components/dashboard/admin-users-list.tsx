"use client"

import { toast } from "sonner"

import { useAdminUsers, useUpdateAdminUser } from "@/hooks/use-admin-users"
import { useAdminRolesOptions } from "@/hooks/use-admin-roles"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { InviteUserDialog } from "@/components/dashboard/invite-user-dialog"
import { ApiError } from "@/lib/api-client"

export function AdminUsersList() {
  const { data } = useAdminUsers()
  const { data: rolesData } = useAdminRolesOptions()
  const updateMutation = useUpdateAdminUser()

  async function toggleStatus(id: string, currentStatus: string) {
    const next = currentStatus === "active" ? "suspended" : "active"
    try {
      await updateMutation.mutateAsync({ id, status: next })
      toast.success(`User ${next}`)
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Couldn't update user")
    }
  }

  async function changeRole(id: string, roleId: string) {
    try {
      await updateMutation.mutateAsync({ id, roleId })
      toast.success("Role updated")
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Couldn't update role")
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <InviteUserDialog />
      </div>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {data.users.map((u) => (
              <tr key={u.id} className="border-b border-border last:border-0">
                <td className="px-4 py-3 font-medium text-ink">{u.name}</td>
                <td className="px-4 py-3 text-ink-muted">{u.email}</td>
                <td className="px-4 py-3">
                  <Select value={u.role?.id ?? ""} onValueChange={(v) => changeRole(u.id, String(v))}>
                    <SelectTrigger className="h-8 w-44 text-xs">
                      <SelectValue placeholder="No role" />
                    </SelectTrigger>
                    <SelectContent>
                      {rolesData?.roles.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge label={u.status} tone={u.status === "active" ? "success" : u.status === "suspended" ? "danger" : "faint"} />
                </td>
                <td className="px-4 py-3 text-ink-muted">{new Date(u.createdAt).toLocaleDateString()}</td>
                <td className="px-4 py-3 text-right">
                  <Button variant="outline" size="sm" onClick={() => toggleStatus(u.id, u.status)} disabled={updateMutation.isPending}>
                    {u.status === "active" ? "Deactivate" : "Activate"}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
