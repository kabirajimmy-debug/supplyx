import { resolveSuperAdminSession } from "@/lib/session"
import { SuperAdminHeader } from "@/components/superadmin/superadmin-header"
import { SuperAdminNav } from "@/components/superadmin/superadmin-nav"
import { RedirectClient } from "@/components/dashboard/redirect-client"

export const dynamic = "force-dynamic"

export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const state = await resolveSuperAdminSession()

  switch (state.kind) {
    case "unauthenticated":
      return <RedirectClient to="/auth/sign-in" label="sign in" />
    case "suspended":
      return <RedirectClient to="/auth/sign-in?error=account_suspended" label="sign in" />
    case "not-superadmin":
      return <RedirectClient to="/dashboard" label="the dashboard" />
  }

  const { user } = state

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      <SuperAdminHeader userName={user.name} />
      <div className="flex min-w-0 flex-1 overflow-hidden">
        <SuperAdminNav />
        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  )
}
