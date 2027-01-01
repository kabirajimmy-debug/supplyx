import { Suspense } from "react"

import Link from "next/link"

import { PageHeader } from "@/components/dashboard/page-header"
import { ErrorBoundary } from "@/components/error-boundary"
import { TableSkeleton } from "@/components/table-skeleton"
import { BillingView } from "@/components/billing/billing-view"
import { Button } from "@/components/ui/button"
import { resolveDashboardSession } from "@/lib/session"
import { opsBillingUrl } from "@/lib/opsvision-config"
import { opsRegisterUrl } from "@/lib/trial"

export default async function BillingPage() {
  const ctx = await resolveDashboardSession()
  const ops = ctx.kind === "ok" && ctx.org.opsTenantId ? ctx.org : null
  // A company on its own 2-day trial subscribes on OPSVision too.
  const trial = ctx.kind === "ok" && !ctx.org.opsTenantId && ctx.org.status === "TRIAL" ? ctx.org : null
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="Billing"
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Administration" }, { label: "Billing" }]}
        actions={
          <Button variant="outline" size="sm" render={<Link href="/dashboard/admin/users" />} nativeButton={false}>
            Users
          </Button>
        }
      />
      <div className="p-4 md:p-6">
        {ops ? (
          // Paid on OPSVision: plans, invoices and payments live there.
          <div className="max-w-2xl space-y-3 rounded-xl border bg-card p-6 text-sm">
            <h2 className="text-lg font-semibold">Your plan is on OPSVision</h2>
            <p className="text-muted-foreground">{ops.name} pays for SupplyX through OPSVision. Plans, renewals, invoices and payments are all handled there.</p>
            {ops.opsAccessUntil && <p>Paid until {ops.opsAccessUntil.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</p>}
            <a href={opsBillingUrl} className="inline-flex h-9 items-center rounded-md bg-primary px-4 font-medium text-primary-foreground">Open OPSVision billing</a>
          </div>
        ) : trial ? (
          <div className="max-w-2xl space-y-3 rounded-xl border bg-card p-6 text-sm">
            <h2 className="text-lg font-semibold">You&apos;re on a free trial</h2>
            <p className="text-muted-foreground">
              {trial.opsAccessUntil
                ? `Your 2-day trial ends on ${trial.opsAccessUntil.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}.`
                : "Your trial is active."}{" "}
              SupplyX subscriptions are paid on OPSVision: register your company there with this email, choose SupplyX and pay by bank. Once OPSVision approves the payment, sign in with OPSVision and this organization carries on with all its data.
            </p>
            <a href={opsRegisterUrl} className="inline-flex h-9 items-center rounded-md bg-primary px-4 font-medium text-primary-foreground">Subscribe on OPSVision</a>
          </div>
        ) : (
          <ErrorBoundary>
            <Suspense fallback={<TableSkeleton />}>
              <BillingView />
            </Suspense>
          </ErrorBoundary>
        )}
      </div>
    </div>
  )
}
