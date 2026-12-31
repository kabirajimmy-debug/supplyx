import { Profile } from "@/components/auth"
import { requireOrgSession } from "@/lib/session"

export const dynamic = "force-dynamic"

export default async function ProfilePage() {
  const { user, org, role } = await requireOrgSession()

  return (
    <Profile
      user={{ name: user.name, email: user.email, image: user.image }}
      org={{ name: org.name }}
      role={role ? { name: role.name } : null}
    />
  )
}
