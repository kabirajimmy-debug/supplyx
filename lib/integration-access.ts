import { ApiAuthError } from "@/lib/api-auth"
import { PERMISSIONS } from "@/lib/rbac"

/** Connecting tax and payment systems: organisation admins only. */
export function requireOrgAdmin(session: { permissions: string[] }) {
  if (!session.permissions.includes(PERMISSIONS.ADMIN.MANAGE_ORG)) throw new ApiAuthError("Only administrators can change integrations", 403)
}
