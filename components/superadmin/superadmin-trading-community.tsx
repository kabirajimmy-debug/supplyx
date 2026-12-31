"use client"

import { toast } from "sonner"
import { Building2, CheckCircle2, ShieldCheck, FileText, ShoppingBag, Handshake, TrendingUp } from "lucide-react"

import { useSuperAdminTradingCommunity, useUpdateTradingProfileVerification } from "@/hooks/use-superadmin"
import { KpiCard } from "@/components/control-tower/kpi-card"
import { StatusBadge, type StatusTone } from "@/components/status-badge"
import { Card } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const VERIFICATION_TONE: Record<string, StatusTone> = {
  PENDING: "faint",
  UNDER_REVIEW: "info",
  VERIFIED: "success",
  REJECTED: "danger",
  SUSPENDED: "danger",
}

function fmtMoney(n: number) {
  return `$${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`
}

function ProfileRow({ profile }: { profile: ReturnType<typeof useSuperAdminTradingCommunity>["data"]["profiles"][number] }) {
  const updateMutation = useUpdateTradingProfileVerification(profile.id)

  async function handleChange(value: string) {
    try {
      await updateMutation.mutateAsync(value)
      toast.success("Verification status updated")
    } catch {
      toast.error("Something went wrong — please try again")
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 last:border-0">
      <div>
        <p className="font-medium text-ink">{profile.displayName}</p>
        <p className="text-xs text-ink-faint">
          {profile.org.name}
          {profile.org.country ? ` · ${profile.org.country}` : ""} · {profile.isPublished ? "Published" : "Not published"}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <StatusBadge label={profile.verificationStatus} tone={VERIFICATION_TONE[profile.verificationStatus]} />
        <Select value={profile.verificationStatus} onValueChange={(v) => v && handleChange(String(v))}>
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="UNDER_REVIEW">Under review</SelectItem>
            <SelectItem value="VERIFIED">Verified</SelectItem>
            <SelectItem value="REJECTED">Rejected</SelectItem>
            <SelectItem value="SUSPENDED">Suspended</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}

export function SuperAdminTradingCommunity() {
  const { data } = useSuperAdminTradingCommunity()
  const { summary, profiles } = data

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <KpiCard label="Registered companies" value={String(summary.registeredCompanies)} icon={Building2} accent="brand" />
        <KpiCard label="Published companies" value={String(summary.publishedCompanies)} icon={CheckCircle2} accent="teal" />
        <KpiCard label="Verified companies" value={String(summary.verifiedCompanies)} icon={ShieldCheck} accent="success" />
        <KpiCard label="Open community RFQs" value={String(summary.openCommunityRfqs)} icon={FileText} accent="indigo" />
        <KpiCard label="Published listings" value={String(summary.publishedListings)} icon={ShoppingBag} accent="purple" />
        <KpiCard label="Active trades" value={String(summary.activeTrades)} icon={Handshake} accent="secondary" />
        <KpiCard label="Completed trades" value={String(summary.completedTrades)} icon={CheckCircle2} accent="success" />
        <KpiCard label="Total trade value" value={fmtMoney(summary.totalTradeValue)} icon={TrendingUp} accent="secondary" />
      </div>

      <Card>
        {profiles.length === 0 ? (
          <p className="p-4 text-sm text-ink-faint">No organizations have created a Trading Profile yet.</p>
        ) : (
          profiles.map((profile) => <ProfileRow key={profile.id} profile={profile} />)
        )}
      </Card>
    </div>
  )
}
