import { ApiAuthError } from "@/lib/api-auth"
import { PERMISSIONS, SYSTEM_ROLE_FINANCE_MANAGER } from "@/lib/rbac"

/** Manual journals and the chart of accounts: org admins and finance managers only. */
export function requireFinanceManager(session: { permissions: string[]; role: { name: string } | null }) {
  if (session.permissions.includes(PERMISSIONS.ADMIN.MANAGE_ORG) || session.role?.name === SYSTEM_ROLE_FINANCE_MANAGER) return
  throw new ApiAuthError("Only administrators and finance managers can do this", 403)
}
