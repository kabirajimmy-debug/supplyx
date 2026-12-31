import { resolveCarrierSession } from "@/lib/session"
import { CarrierTopBar } from "@/components/carrier-portal/carrier-top-bar"
import { RedirectClient } from "@/components/dashboard/redirect-client"

export const dynamic = "force-dynamic"

export default async function CarrierPortalLayout({ children }: { children: React.ReactNode }) {
  const state = await resolveCarrierSession()

  switch (state.kind) {
    case "unauthenticated":
      return <RedirectClient to="/auth/sign-in" label="sign in" />
    case "suspended":
      return <RedirectClient to="/auth/sign-in?error=account_suspended" label="sign in" />
    case "not-carrier":
      return <RedirectClient to="/dashboard" label="the dashboard" />
  }

  const { user, carrier } = state

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      <CarrierTopBar carrierName={carrier.name} userName={user.name} />
      <main className="flex-1 overflow-y-auto">{children}</main>
    </div>
  )
}
