import { ApiAuthError, requireApiSession, requireAiEntitlement } from "@/lib/api-auth"
import { PERMISSIONS, hasPermission, modulePermissionKeys } from "@/lib/rbac"

/**
 * Agent Command Centre access. Anyone whose org has the AI entitlement can
 * assign work and read results (same boundary as the SupplyX AI chat). The
 * accountability-bearing operations — approving/rejecting an agent's
 * action, verifying a discovered supplier, activating/deactivating agents,
 * and writing approved memory rules — additionally require Org Admin
 * (admin:manage_org) or a custom role granted "advisor:manage".
 */
export async function requireAgentSession() {
  const session = await requireApiSession()
  requireAiEntitlement(session.org)
  return session
}

export function canManageAgents(permissions: string[]) {
  const [, manage] = modulePermissionKeys("advisor")
  return hasPermission(permissions, PERMISSIONS.ADMIN.MANAGE_ORG) || hasPermission(permissions, manage)
}

export async function requireAgentManager() {
  const session = await requireAgentSession()
  if (!canManageAgents(session.permissions)) {
    throw new ApiAuthError("Approving agent actions requires Org Admin or the 'AI Advisor: manage' permission", 403)
  }
  return session
}
