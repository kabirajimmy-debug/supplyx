import { Suspense } from "react"
import Image from "next/image"

import { PageHeader } from "@/components/dashboard/page-header"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { Skeleton } from "@/components/ui/skeleton"
import { ControlTowerKpis } from "@/components/control-tower/control-tower-kpis"
import { SupplyChainNetwork } from "@/components/control-tower/supply-chain-network"
import { AttentionPanel } from "@/components/control-tower/attention-panel"
import { ActivityFeed } from "@/components/control-tower/activity-feed"
import { GlobalNetworkMapLoader } from "@/components/control-tower/global-network-map-loader"
import { SpendTrendChart } from "@/components/control-tower/spend-trend-chart"
import { OnTimeDeliveryChart } from "@/components/control-tower/on-time-delivery-chart"
import { requireOrgSession } from "@/lib/session"
import { tenantDb } from "@/lib/tenant-db"

function greeting() {
  const hour = new Date().getHours()
  if (hour < 12) return "Good morning"
  if (hour < 18) return "Good afternoon"
  return "Good evening"
}

export default async function DashboardPage() {
  const { user, org, role, orgId } = await requireOrgSession()
  const db = tenantDb(orgId)

  const [recentActivity, memberCount] = await Promise.all([
    db.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { user: { select: { name: true } } },
    }),
    db.user.count(),
  ])

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Global Supply Chain Control Tower"
        description="Real-time visibility across procurement, inventory, logistics and operations."
        breadcrumbs={[{ label: "Dashboard" }]}
      />

      <div className="grid gap-6 p-4 md:p-6">
        <Card className="relative overflow-hidden border-0 shadow-[var(--shadow-lg)]">
          <Image src="/supply-chain-hero.png" alt="" fill priority sizes="100vw" className="object-cover" />
          <div className="absolute inset-0 bg-[image:linear-gradient(115deg,rgba(17,27,58,0.92)_0%,rgba(17,27,58,0.8)_35%,rgba(37,99,235,0.55)_100%)]" />

          <div className="relative flex flex-col gap-5 p-6">
            <div>
              <p className="text-sm font-medium text-white/60">
                {greeting()}, {user.name.split(" ")[0]} — {org.name} &middot; {role?.name ?? "No role assigned"} &middot;{" "}
                {memberCount} member(s)
              </p>
              <h2 className="mt-0.5 text-2xl font-bold tracking-tight text-white">Global Supply Chain Control Tower</h2>
              <p className="mt-1 text-sm text-white/70">
                Real-time visibility across procurement, inventory, logistics and operations.
              </p>
            </div>

            <div id="network">
              <ErrorBoundary>
                <Suspense fallback={<Skeleton className="h-24 w-full rounded-xl" />}>
                  <SupplyChainNetwork />
                </Suspense>
              </ErrorBoundary>
            </div>
          </div>
        </Card>

        <ErrorBoundary>
          <Suspense fallback={<TableSkeleton rows={2} />}>
            <ControlTowerKpis />
          </Suspense>
        </ErrorBoundary>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">Global network map</CardTitle>
              <CardDescription>Warehouses, carriers, suppliers and shipment lanes with recorded locations.</CardDescription>
            </CardHeader>
            <CardContent>
              <ErrorBoundary>
                <Suspense fallback={<Skeleton className="h-80 w-full rounded-xl" />}>
                  <GlobalNetworkMapLoader />
                </Suspense>
              </ErrorBoundary>
            </CardContent>
          </Card>

          <div id="attention">
            <ErrorBoundary>
              <Suspense fallback={<TableSkeleton rows={3} />}>
                <AttentionPanel />
              </Suspense>
            </ErrorBoundary>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Spend trend</CardTitle>
              <CardDescription>Committed purchase order spend by month.</CardDescription>
            </CardHeader>
            <CardContent>
              <ErrorBoundary>
                <Suspense fallback={<Skeleton className="h-56 w-full" />}>
                  <SpendTrendChart />
                </Suspense>
              </ErrorBoundary>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">On-time delivery</CardTitle>
              <CardDescription>Delivered shipments that arrived by their ETA.</CardDescription>
            </CardHeader>
            <CardContent>
              <ErrorBoundary>
                <Suspense fallback={<Skeleton className="h-36 w-full" />}>
                  <OnTimeDeliveryChart />
                </Suspense>
              </ErrorBoundary>
            </CardContent>
          </Card>
        </div>

        <ActivityFeed
          entries={recentActivity.map((entry) => ({
            id: entry.id,
            actorName: entry.user?.name ?? null,
            action: entry.action,
            entityType: entry.entityType,
            createdAt: entry.createdAt,
          }))}
        />
      </div>
    </div>
  )
}
