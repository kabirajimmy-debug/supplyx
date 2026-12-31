import { headers } from "next/headers"
import { resolveDashboardSession } from "@/lib/session"
import { resolveEntitlements } from "@/lib/entitlements"
import { moduleKeyForPath } from "@/lib/modules"
import { EnterpriseHeader } from "@/components/dashboard/enterprise-header"
import { SidebarNavigation } from "@/components/dashboard/sidebar-navigation"
import { CommandPalette } from "@/components/dashboard/command-palette"
import { ModuleNotEntitled } from "@/components/dashboard/module-not-entitled"
import { RedirectClient } from "@/components/dashboard/redirect-client"
import { ChatPanel } from "@/components/ai/chat-panel"
import { ChatPanelProvider } from "@/components/ai/chat-panel-store"

export const dynamic = "force-dynamic"

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const state = await resolveDashboardSession()

  // Every non-"ok" state leaves /dashboard entirely — rendered via a
  // client-side redirect rather than next/navigation's redirect(), which is
  // unreliable from inside this layout in this app's dev environment (see
  // lib/session.ts's resolveDashboardSession() for the full explanation).
  switch (state.kind) {
    case "unauthenticated":
      return <RedirectClient to="/auth/sign-in" label="sign in" />
    case "suspended":
      return <RedirectClient to="/auth/sign-in?error=account_suspended" label="sign in" />
    case "carrier":
      return <RedirectClient to="/carrier-portal" label="the carrier portal" />
    case "superadmin-only":
      return <RedirectClient to="/superadmin" label="the Super Admin console" />
    case "pending":
      return <RedirectClient to="/auth/pending-approval" label="your organization's status" />
    case "restricted":
      return <RedirectClient to="/auth/access-restricted" label="your organization's status" />
  }

  const { user, org, role } = state
  const entitledModules = org.subscriptionPlan ? [...resolveEntitlements(org)] : null

  // Module-entitlement gate — a blocking screen in place of {children}, for
  // the same redirect()-reliability reason as above.
  let blocked = false
  if (entitledModules) {
    const pathname = (await headers()).get("x-pathname") ?? ""
    const requiredModule = moduleKeyForPath(pathname)
    blocked = !!requiredModule && !entitledModules.includes(requiredModule)
  }

  return (
    <ChatPanelProvider>
      <div className="flex h-screen flex-col overflow-hidden bg-background">
        <EnterpriseHeader
          user={{ name: user.name, email: user.email, image: user.image }}
          orgName={org.name}
          roleName={role?.name}
          entitledModules={entitledModules}
        />
        <div className="flex min-w-0 flex-1 overflow-hidden">
          <SidebarNavigation entitledModules={entitledModules} />
          <main className="flex flex-1 flex-col overflow-y-auto">{blocked ? <ModuleNotEntitled /> : children}</main>
          <ChatPanel entitled={!entitledModules || entitledModules.includes("advisor")} />
        </div>
      </div>
      <CommandPalette />
    </ChatPanelProvider>
  )
}
