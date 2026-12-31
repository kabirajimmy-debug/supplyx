import { redirect } from "next/navigation"
import { getCurrentSession } from "@/lib/session"
import { prisma } from "@/lib/prisma"
import { AuthShell } from "@/components/auth/auth-shell"
import { LogoutButton } from "@/components/auth/logout-button"

export default async function PendingApprovalPage() {
  const session = await getCurrentSession()
  if (!session) redirect("/auth/sign-in")

  const user = await prisma.user.findUnique({ where: { id: session.user.id }, include: { org: true } })
  if (!user?.org) redirect("/auth/sign-in")
  if (user.org.status !== "PENDING") redirect("/dashboard")

  return (
    <AuthShell title="Registration under review" subtitle={user.org.name}>
      <div className="space-y-4 text-sm text-ink-muted">
        <p>
          Thanks for registering <span className="font-medium text-ink">{user.org.name}</span> with Global Supply
          Chain Cloud. A platform administrator is reviewing your organization and will approve it shortly.
        </p>
        <p>You&apos;ll be able to sign in normally as soon as your organization is approved and a subscription plan is assigned.</p>
        <LogoutButton />
      </div>
    </AuthShell>
  )
}
