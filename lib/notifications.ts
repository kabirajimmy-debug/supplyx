import { tenantDb } from "@/lib/tenant-db"

/**
 * Notifies every active user of an org about an event — a plain, shared
 * writer to the Notification table (see lib/inventory.ts's reorder-point
 * notifier for the original single-tenant version of this pattern, and
 * lib/trading-community.ts for its first cross-tenant use). Uses
 * tenantDb(orgId) for the *target* org — a normal, org-scoped write, not a
 * cross-tenant read, regardless of which org's context the caller is in.
 */
export async function notifyOrgUsers(orgId: string, type: string, message: string) {
  const db = tenantDb(orgId)
  const activeUsers = await db.user.findMany({ where: { status: "active" }, select: { id: true } })
  if (activeUsers.length === 0) return
  await db.notification.createMany({
    data: activeUsers.map((u) => ({ orgId, userId: u.id, type, message })),
  })
}
