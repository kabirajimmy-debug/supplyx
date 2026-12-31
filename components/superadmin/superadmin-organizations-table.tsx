"use client"

import { useState } from "react"
import Link from "next/link"
import { Building2, Plus } from "lucide-react"

import { useSuperAdminOrganizations } from "@/hooks/use-superadmin-organizations"
import { DataTable } from "@/components/data-table"
import { superAdminOrgColumns } from "@/components/superadmin/superadmin-org-columns"
import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ORGANIZATION_STATUS_CONFIG } from "@/lib/status-config"

export function SuperAdminOrganizationsTable() {
  const { data } = useSuperAdminOrganizations()
  const [status, setStatus] = useState<string>("")
  const [country, setCountry] = useState<string>("")

  if (data.organizations.length === 0) {
    return (
      <EmptyState
        icon={Building2}
        title="No organisations yet"
        description="Provision your first organisation to start onboarding customers."
        action={
          <Button render={<Link href="/superadmin/organizations/new" />} nativeButton={false}>
            <Plus className="size-4" /> New organisation
          </Button>
        }
      />
    )
  }

  const countries = [...new Set(data.organizations.map((o) => o.country).filter((c): c is string => !!c))].sort()

  const filtered = data.organizations.filter((o) => {
    if (status && o.status !== status) return false
    if (country && o.country !== country) return false
    return true
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Select value={status || "__all"} onValueChange={(v) => setStatus(v === "__all" ? "" : String(v))}>
            <SelectTrigger className="w-full sm:w-44">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all">All statuses</SelectItem>
              {Object.entries(ORGANIZATION_STATUS_CONFIG).map(([key, cfg]) => (
                <SelectItem key={key} value={key}>
                  {cfg.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {countries.length > 0 && (
            <Select value={country || "__all"} onValueChange={(v) => setCountry(v === "__all" ? "" : String(v))}>
              <SelectTrigger className="w-full sm:w-44">
                <SelectValue placeholder="All countries" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all">All countries</SelectItem>
                {countries.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
        <Button render={<Link href="/superadmin/organizations/new" />} nativeButton={false}>
          <Plus className="size-4" /> New organisation
        </Button>
      </div>
      <DataTable columns={superAdminOrgColumns} data={filtered} searchPlaceholder="Search organisations, tenant IDs..." />
    </div>
  )
}
