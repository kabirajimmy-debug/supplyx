import { redirect } from "next/navigation"
import { getCurrentSession } from "@/lib/session"
import { prisma } from "@/lib/prisma"
import { AuthShell } from "@/components/auth/auth-shell"
import { LogoutButton } from "@/components/auth/logout-button"
import { resolveOrgAccessState, restrictedMessage } from "@/lib/entitlements"
import { opsBillingUrl, opsvisionConfigured } from "@/lib/opsvision-config"
import { isTrialEnded, opsRegisterUrl } from "@/lib/trial"

export default async function AccessRestrictedPage() {
  const session = await getCurrentSession()
  if (!session) redirect("/auth/sign-in")

  const user = await prisma.user.findUnique({ where: { id: session.user.id }, include: { org: true } })
  if (!user?.org) redirect("/auth/sign-in")
  if (resolveOrgAccessState(user.org.status, user.org.opsAccessUntil) !== "restricted") redirect("/dashboard")

  const message = restrictedMessage(user.org)
  const trialEnded = isTrialEnded(user.org)
  const opsPlanEnded = Boolean(user.org.opsTenantId && user.org.opsAccessUntil && user.org.opsAccessUntil <= new Date())
  // Subscriptions are paid on OPSVision, where the OPSVision Super Admin approves the payment.
  const canSubscribe = trialEnded || opsPlanEnded

  return (
    <AuthShell title={trialEnded ? "Your free trial has ended" : "Access restricted"} subtitle={user.org.name}>
      <div className="space-y-4 text-sm text-ink-muted">
        <p>{message}</p>
        <p>Your organization&apos;s data has not been deleted and will be available again as soon as access is restored.</p>
        {canSubscribe && (
          <div className="flex flex-col gap-3">
            <a
              href={user.org.opsTenantId ? opsBillingUrl : opsRegisterUrl}
              className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              Subscribe on OPSVision
            </a>
            {opsvisionConfigured && (
              <a
                href="/sso/opsvision/start"
                className="inline-flex h-10 items-center justify-center rounded-md border border-border px-4 text-sm font-medium text-ink hover:bg-muted"
              >
                I&apos;ve paid: sign in with OPSVision
              </a>
            )}
            {!user.org.opsTenantId && (
              <p className="text-xs">
                Register your company on OPSVision with this email, choose SupplyX and pay by bank. Once OPSVision approves the payment, come back and sign in with OPSVision: this organization opens again with all its data.
              </p>
            )}
          </div>
        )}
        <LogoutButton />
      </div>
    </AuthShell>
  )
}
