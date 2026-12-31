import { CarrierInviteAccept } from "@/components/auth/carrier-invite-accept"
import { AuthShell } from "@/components/auth/auth-shell"

export default async function CarrierInvitePage({ searchParams }: { searchParams: Promise<{ uid?: string; token?: string }> }) {
  const { uid, token } = await searchParams

  if (!uid || !token) {
    return (
      <AuthShell title="Invalid invite link" subtitle="This link is missing required information — ask whoever invited you to send a new one.">
        <div />
      </AuthShell>
    )
  }

  return <CarrierInviteAccept userId={uid} token={token} />
}
