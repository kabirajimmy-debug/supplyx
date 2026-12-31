"use client"

import { useState } from "react"
import { toast } from "sonner"
import { ShieldCheck, Plus } from "lucide-react"

import { useAdminRoles, useCreateAdminRole } from "@/hooks/use-admin-roles"
import { PERMISSIONS, modulePermissionKeys } from "@/lib/rbac"
import { MODULE_KEYS, MODULE_LABELS } from "@/lib/modules"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { StatusBadge } from "@/components/status-badge"
import { Dialog, DialogTrigger, DialogContent } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { ApiError } from "@/lib/api-client"

function CreateRoleDialog() {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [permissions, setPermissions] = useState<Set<string>>(new Set())
  const createMutation = useCreateAdminRole()

  function togglePermission(key: string) {
    setPermissions((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    try {
      await createMutation.mutateAsync({ name, description: description || undefined, permissions: [...permissions] })
      toast.success("Role created")
      setOpen(false)
      setName("")
      setDescription("")
      setPermissions(new Set())
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Couldn't create role")
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus className="size-4" /> New role
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <form onSubmit={handleSubmit} className="max-h-[80vh] space-y-4 overflow-y-auto p-6">
          <h2 className="text-lg font-bold text-ink">Create a custom role</h2>
          <div>
            <Label htmlFor="role-name">Role name</Label>
            <Input id="role-name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="role-description">Description</Label>
            <Input id="role-description" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div>
            <p className="mb-2 text-sm font-medium text-ink">Administration</p>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(PERMISSIONS.ADMIN).map(([key, value]) => (
                <label key={value} className="flex items-center gap-2 text-sm text-ink">
                  <Checkbox checked={permissions.has(value)} onCheckedChange={() => togglePermission(value)} />
                  {key.replaceAll("_", " ").toLowerCase()}
                </label>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium text-ink">Module access</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {MODULE_KEYS.map((key) => {
                const [viewKey, manageKey] = modulePermissionKeys(key)
                return (
                  <div key={key} className="space-y-1">
                    <p className="text-xs font-semibold text-ink-muted">{MODULE_LABELS[key]}</p>
                    <label className="flex items-center gap-1.5 text-xs text-ink">
                      <Checkbox checked={permissions.has(viewKey)} onCheckedChange={() => togglePermission(viewKey)} />
                      View
                    </label>
                    <label className="flex items-center gap-1.5 text-xs text-ink">
                      <Checkbox checked={permissions.has(manageKey)} onCheckedChange={() => togglePermission(manageKey)} />
                      Manage
                    </label>
                  </div>
                )
              })}
            </div>
          </div>
          <Button type="submit" className="w-full" disabled={createMutation.isPending}>
            {createMutation.isPending ? "Creating..." : "Create role"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function AdminRolesList() {
  const { data } = useAdminRoles()

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <CreateRoleDialog />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.roles.map((role) => (
          <Card key={role.id}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-1.5 text-base">
                  <ShieldCheck className="size-4 text-brand" /> {role.name}
                </CardTitle>
                {role.isSystem && <StatusBadge label="System" tone="faint" />}
              </div>
              {role.description && <CardDescription>{role.description}</CardDescription>}
            </CardHeader>
            <CardContent>
              <p className="text-xs text-ink-faint">{role.permissions.length} permission(s)</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
