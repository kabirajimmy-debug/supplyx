import { tenantDb } from "@/lib/tenant-db"

interface LogAuditParams {
  orgId: string
  userId: string | null
  action: string
  entityType: string
  entityId: string
  before?: unknown
  after?: unknown
}

/**
 * Records an immutable audit entry. Call this from every mutation (create,
 * update, delete, status transition, approval) across every module — it is a
 * hard requirement, not optional polish. AuditLog rows can only ever be
 * created, never updated or deleted (enforced in lib/tenant-db.ts).
 */
export async function logAudit({ orgId, userId, action, entityType, entityId, before, after }: LogAuditParams) {
  const db = tenantDb(orgId)
  await db.auditLog.create({
    data: {
      // tenantDb() also stamps orgId at runtime (and would overwrite this if
      // it differed) — it's passed explicitly here only to satisfy the
      // static Prisma input type, which doesn't know about the extension.
      orgId,
      userId,
      action,
      entityType,
      entityId,
      before: before === undefined ? undefined : (before as object),
      after: after === undefined ? undefined : (after as object),
    },
  })
}
