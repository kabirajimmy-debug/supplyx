"use client"

import { useState } from "react"
import { Building2, Loader2 } from "lucide-react"

import { useCompanyDirectory } from "@/hooks/use-trading-community"
import { DataTable } from "@/components/data-table"
import { directoryColumns } from "@/components/trading-community/directory-columns"
import { EmptyState } from "@/components/empty-state"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const COMPANY_TYPES = [
  { value: "__all", label: "All types" },
  { value: "manufacturer", label: "Manufacturer" },
  { value: "supplier", label: "Supplier" },
  { value: "distributor", label: "Distributor" },
  { value: "buyer", label: "Buyer" },
  { value: "logistics", label: "Logistics provider" },
  { value: "customs", label: "Customs broker" },
  { value: "service", label: "Service provider" },
]

export function CompanyDirectory() {
  const [q, setQ] = useState("")
  const [companyType, setCompanyType] = useState("__all")
  const [verifiedOnly, setVerifiedOnly] = useState(false)

  const { data, isLoading, isFetching } = useCompanyDirectory({
    q: q.trim() || undefined,
    companyType: companyType === "__all" ? undefined : companyType,
    verifiedOnly,
  })

  const profiles = data?.profiles ?? []

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search companies, capabilities..." />
          {isFetching && <Loader2 className="absolute right-2 top-1/2 size-4 -translate-y-1/2 animate-spin text-ink-faint" />}
        </div>
        <Select value={companyType} onValueChange={(v) => v && setCompanyType(String(v))}>
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {COMPANY_TYPES.map((t) => (
              <SelectItem key={t.value} value={t.value}>
                {t.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <label className="flex items-center gap-2 text-sm text-ink-muted">
          <Checkbox checked={verifiedOnly} onCheckedChange={(checked) => setVerifiedOnly(!!checked)} />
          Verified only
        </label>
      </div>

      {isLoading ? (
        <p className="text-sm text-ink-faint">Loading directory...</p>
      ) : profiles.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No companies found"
          description="No published trading profiles match these filters yet. Try broadening your search, or check back as more companies join the Trading Community."
        />
      ) : (
        <DataTable columns={directoryColumns} data={profiles} searchPlaceholder="Filter results..." />
      )}
    </div>
  )
}
