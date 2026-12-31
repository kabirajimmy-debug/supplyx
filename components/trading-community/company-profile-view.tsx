"use client"

import { Globe2, MapPin } from "lucide-react"

import { useDirectoryCompany } from "@/hooks/use-trading-community"
import { StatusBadge } from "@/components/status-badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

const VERIFICATION_TONE = {
  PENDING: "faint",
  UNDER_REVIEW: "info",
  VERIFIED: "success",
  REJECTED: "danger",
  SUSPENDED: "danger",
} as const

const COMPANY_TYPE_LABELS: Record<string, string> = {
  manufacturer: "Manufacturer",
  supplier: "Supplier",
  distributor: "Distributor",
  buyer: "Buyer",
  logistics: "Logistics provider",
  customs: "Customs broker",
  service: "Service provider",
}

function TagList({ items }: { items: string[] }) {
  if (items.length === 0) return <p className="text-sm text-ink-faint">None listed.</p>
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <span key={item} className="rounded-full bg-muted px-3 py-1 text-xs text-ink-muted">
          {item}
        </span>
      ))}
    </div>
  )
}

export function CompanyProfileView({ orgId }: { orgId: string }) {
  const { data: profile } = useDirectoryCompany(orgId)

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="text-lg">{profile.displayName}</CardTitle>
            {profile.tagline && <p className="mt-1 text-sm text-ink-muted">{profile.tagline}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-ink-faint">
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" /> {profile.org.country ?? "Location not listed"}
              </span>
              <span>{COMPANY_TYPE_LABELS[profile.companyType] ?? profile.companyType}</span>
              {profile.yearsInBusiness != null && <span>{profile.yearsInBusiness} years in business</span>}
            </div>
          </div>
          <StatusBadge label={profile.verificationStatus} tone={VERIFICATION_TONE[profile.verificationStatus]} />
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base inline-flex items-center gap-2">
            <Globe2 className="size-4" /> Countries served
          </CardTitle>
        </CardHeader>
        <CardContent>
          <TagList items={profile.countriesServed} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Trade capabilities</CardTitle>
        </CardHeader>
        <CardContent>
          <TagList items={profile.tradeCapabilities} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Certifications</CardTitle>
        </CardHeader>
        <CardContent>
          <TagList items={profile.certifications} />
        </CardContent>
      </Card>
    </div>
  )
}
