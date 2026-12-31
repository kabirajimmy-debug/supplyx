import { AuthShell } from "@/components/auth/auth-shell"
import { opsBillingUrl } from "@/lib/opsvision-config"

const MESSAGES: Record<string, string> = {
  plan: "Your company's OPSVision plan doesn't include SupplyX right now, or it has ended. Add SupplyX or renew on OPSVision, then open SupplyX again.",
  company: "Your OPSVision account isn't part of a company yet. Finish setting up your company on OPSVision, then try again.",
  "other-company": "This account already belongs to a different organization in SupplyX. Contact support so we can move it.",
  unreachable: "We couldn't reach OPSVision to check your plan. Please try again in a moment.",
  account: "We couldn't finish the OPSVision sign-in. Please try again.",
}

/** Shown when OPSVision signs someone in but they can't use SupplyX right now. */
export default async function OpsvisionNoticePage({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const { reason } = await searchParams
  const key = reason && reason in MESSAGES ? reason : "plan"
  return (
    <AuthShell title="OPSVision sign-in" subtitle="Sign in with your company's OPSVision account">
      <div className="space-y-4 text-sm text-ink-muted">
        <p>{MESSAGES[key]}</p>
        <div className="flex flex-col gap-2 font-medium">
          {(key === "plan" || key === "company") && <a href={opsBillingUrl} className="underline underline-offset-4">Open OPSVision billing</a>}
          <a href="/sso/opsvision/start" className="underline underline-offset-4">Try again with OPSVision</a>
          <a href="/auth/sign-in" className="underline underline-offset-4">Back to sign in</a>
        </div>
      </div>
    </AuthShell>
  )
}
