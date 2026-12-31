"use client"

import { useState } from "react"
import { toast } from "sonner"

import {
  useSuperAdminOrganization,
  useUpdateSuperAdminOrganization,
  useUpdateSuperAdminOrgModules,
} from "@/hooks/use-superadmin-organization"
import { useSuperAdminPlansOptions } from "@/hooks/use-superadmin-plans"
import { MODULE_KEYS, MODULE_LABELS, type ModuleKey } from "@/lib/modules"
import { ORGANIZATION_STATUS_CONFIG } from "@/lib/status-config"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ApiError } from "@/lib/api-client"

export function SuperAdminOrganizationDetail({ id }: { id: string }) {
  const { data } = useSuperAdminOrganization(id)
  const { organization: org, users, auditLogs } = data
  const { data: plansData } = useSuperAdminPlansOptions()
  const updateOrgMutation = useUpdateSuperAdminOrganization(id)
  const updateModulesMutation = useUpdateSuperAdminOrgModules(id)

  const [selectedPlanId, setSelectedPlanId] = useState(org.subscriptionPlan?.id ?? "")
  const [overrides, setOverrides] = useState<Record<string, boolean>>(org.moduleOverrides)

  const statusConfig = ORGANIZATION_STATUS_CONFIG[org.status] ?? { label: org.status, tone: "faint" as const }

  async function handleStatusChange(status: typeof org.status) {
    try {
      await updateOrgMutation.mutateAsync({ status })
      toast.success(`Organisation ${status === "ACTIVE" ? "activated" : status.toLowerCase()}`)
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Couldn't update organisation")
    }
  }

  async function handlePlanChange() {
    try {
      await updateOrgMutation.mutateAsync({ subscriptionPlanId: selectedPlanId || null })
      toast.success("Plan updated")
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Couldn't update plan")
    }
  }

  function toggleOverride(key: ModuleKey) {
    setOverrides((prev) => {
      const next = { ...prev }
      const planHas = org.subscriptionPlan?.modules.includes(key) ?? false
      const currentlyEntitled = key in next ? next[key] : planHas
      next[key] = !currentlyEntitled
      return next
    })
  }

  async function handleSaveModules() {
    try {
      await updateModulesMutation.mutateAsync(overrides as Partial<Record<ModuleKey, boolean>>)
      toast.success("Module entitlements updated")
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Couldn't update modules")
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <StatusBadge label={statusConfig.label} tone={statusConfig.tone} />
        <span className="font-mono text-xs text-ink-muted">{org.tenantCode}</span>
        <span className="text-sm text-ink-muted">{org.subscriptionPlan?.name ?? "No plan assigned"}</span>
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="subscription">Subscription</TabsTrigger>
          <TabsTrigger value="modules">Modules</TabsTrigger>
          <TabsTrigger value="users">Users ({users.length})</TabsTrigger>
          <TabsTrigger value="audit">Audit</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4 pt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Company information</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
              <Field label="Country" value={org.country} />
              <Field label="Currency" value={org.currency} />
              <Field label="Address" value={org.address} />
              <Field label="Phone" value={org.phone} />
              <Field label="Email" value={org.email} />
              <Field label="Tax / registration ID" value={org.taxId} />
              <Field label="Created" value={new Date(org.createdAt).toLocaleDateString()} />
              <Field label="Entitled modules" value={String(org.entitledModules.length)} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="subscription" className="space-y-4 pt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Lifecycle</CardTitle>
              <CardDescription>Data is never deleted on suspend/cancel/expire — only access is gated.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {org.status === "PENDING" && (
                <Button onClick={() => handleStatusChange("ACTIVE")} disabled={updateOrgMutation.isPending}>
                  Approve &amp; activate
                </Button>
              )}
              {org.status !== "SUSPENDED" && org.status !== "PENDING" && (
                <Button variant="destructive" onClick={() => handleStatusChange("SUSPENDED")} disabled={updateOrgMutation.isPending}>
                  Suspend
                </Button>
              )}
              {(org.status === "SUSPENDED" || org.status === "EXPIRED" || org.status === "CANCELLED") && (
                <Button onClick={() => handleStatusChange("ACTIVE")} disabled={updateOrgMutation.isPending}>
                  Reactivate
                </Button>
              )}
              {org.status !== "CANCELLED" && org.status !== "PENDING" && (
                <Button variant="outline" onClick={() => handleStatusChange("CANCELLED")} disabled={updateOrgMutation.isPending}>
                  Cancel
                </Button>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Plan</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-end gap-3">
              <div className="w-64">
                <Select value={selectedPlanId || "__none"} onValueChange={(v) => setSelectedPlanId(v === "__none" ? "" : String(v))}>
                  <SelectTrigger>
                    <SelectValue placeholder="No plan" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">No plan</SelectItem>
                    {plansData?.plans.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handlePlanChange} disabled={updateOrgMutation.isPending}>
                Save plan
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="modules" className="space-y-4 pt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Module entitlements</CardTitle>
              <CardDescription>Overrides the plan&apos;s default modules for this organisation specifically.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {MODULE_KEYS.map((key) => {
                  const planHas = org.subscriptionPlan?.modules.includes(key) ?? false
                  const enabled = key in overrides ? overrides[key] : planHas
                  return (
                    <label key={key} className="flex items-center gap-2 text-sm text-ink">
                      <Checkbox checked={enabled} onCheckedChange={() => toggleOverride(key)} />
                      {MODULE_LABELS[key]}
                    </label>
                  )
                })}
              </div>
              <Button onClick={handleSaveModules} disabled={updateModulesMutation.isPending}>
                Save modules
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="users" className="pt-4">
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Joined</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id} className="border-b border-border last:border-0">
                        <td className="px-4 py-3 font-medium text-ink">
                          {u.name} {u.isSuperAdmin && <StatusBadge label="Super Admin" tone="special" className="ml-1.5" />}
                        </td>
                        <td className="px-4 py-3 text-ink-muted">{u.email}</td>
                        <td className="px-4 py-3 text-ink-muted">{u.role?.name ?? "—"}</td>
                        <td className="px-4 py-3">
                          <StatusBadge label={u.status} tone={u.status === "active" ? "success" : u.status === "suspended" ? "danger" : "faint"} />
                        </td>
                        <td className="px-4 py-3 text-ink-muted">{new Date(u.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit" className="pt-4">
          <Card>
            <CardContent className="p-0">
              {auditLogs.length === 0 ? (
                <p className="p-6 text-center text-sm text-ink-faint">No audit activity recorded yet.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {auditLogs.map((entry) => (
                    <li key={entry.id} className="flex items-center justify-between px-4 py-3 text-sm">
                      <span className="text-ink">
                        <span className="font-medium">{entry.userName}</span> {entry.action.replaceAll("_", " ")} {entry.entityType.toLowerCase()}
                      </span>
                      <span className="text-xs text-ink-muted">{new Date(entry.createdAt).toLocaleString()}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{label}</p>
      <p className="mt-0.5 text-ink">{value || "—"}</p>
    </div>
  )
}
