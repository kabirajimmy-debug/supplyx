"use client"

import Link from "next/link"
import { Users2, FileText, Handshake, ShieldCheck, ArrowRight } from "lucide-react"

import { useTradingCommunitySummary } from "@/hooks/use-trading-community"
import { KpiCard } from "@/components/control-tower/kpi-card"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"

const QUICK_LINKS = [
  { label: "Discover Companies", href: "/dashboard/trading-community/directory", description: "Find suppliers, buyers, and partners across the platform." },
  { label: "Product Marketplace", href: "/dashboard/trading-community/marketplace", description: "Browse products published by other organizations." },
  { label: "Community RFQs", href: "/dashboard/trading-community/rfqs", description: "Respond to RFQs opened to the whole community." },
  { label: "Trade Rooms", href: "/dashboard/trading-community/trades", description: "Manage active deals with your trading partners." },
]

export function TradingCommunityDashboard() {
  const { data } = useTradingCommunitySummary()

  return (
    <div className="space-y-6">
      {!data.hasPublishedProfile && (
        <Card className="border-brand/30 bg-brand/5">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="font-medium text-ink">Publish your Trading Profile</p>
              <p className="text-sm text-ink-muted">Other organizations can&apos;t discover you until you publish a profile.</p>
            </div>
            <Button size="sm" render={<Link href="/dashboard/trading-community/profile" />} nativeButton={false}>
              Set up profile <ArrowRight className="size-4" />
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiCard label="Active trading partners" value={String(data.activeTradingPartners)} icon={Users2} accent="brand" href="/dashboard/trading-community/trades" />
        <KpiCard label="My open community RFQs" value={String(data.myOpenCommunityRfqs)} icon={FileText} accent="indigo" href="/dashboard/procurement/rfqs" />
        <KpiCard label="Active trades" value={String(data.activeTrades)} icon={Handshake} accent="teal" href="/dashboard/trading-community/trades" />
        <KpiCard label="Verified companies" value={String(data.verifiedCompaniesInCommunity)} icon={ShieldCheck} accent="success" href="/dashboard/trading-community/directory" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {QUICK_LINKS.map((link) => (
          <Link key={link.href} href={link.href}>
            <Card className="h-full transition-colors hover:border-brand">
              <CardContent className="flex items-center justify-between gap-3 p-4">
                <div>
                  <p className="font-medium text-ink">{link.label}</p>
                  <p className="text-sm text-ink-muted">{link.description}</p>
                </div>
                <ArrowRight className="size-4 shrink-0 text-ink-faint" />
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}
