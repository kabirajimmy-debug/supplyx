import { redirect } from "next/navigation"
import { getCurrentSession } from "@/lib/session"
import { prisma } from "@/lib/prisma"
import { AuthShell } from "@/components/auth/auth-shell"
import { LogoutButton } from "@/components/auth/logout-button"
import { ACCESS_RESTRICTED_MESSAGES, resolveOrgAccessState } from "@/lib/entitlements"

export default async function AccessRestrictedPage() {
  const session = await getCurrentSession()
  if (!session) redirect("/auth/sign-in")

  const user = await prisma.user.findUnique({ where: { id: session.user.id }, include: { org: true } })
  if (!user?.org) redirect("/auth/sign-in")
  if (resolveOrgAccessState(user.org.status) !== "restricted") redirect("/dashboard")

  const message =
    ACCESS_RESTRICTED_MESSAGES[user.org.status] ?? "Your organization's access is currently restricted."

  return (
    <AuthShell title="Access restricted" subtitle={user.org.name}>
      <div className="space-y-4 text-sm text-ink-muted">
        <p>{message}</p>
        <p>Your organization&apos;s data has not been deleted and will be available again as soon as access is restored.</p>
        <LogoutButton />
      </div>
    </AuthShell>
  )
}
