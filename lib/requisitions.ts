import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import type { RequisitionInput } from "@/lib/validations/procurement"

/** Shared by the manual "New Requisition" form and the AI chat assistant's confirmed proposals — same write path, same audit trail either way. */
export async function createRequisition(orgId: string, userId: string, data: RequisitionInput) {
  const db = tenantDb(orgId)
  const requisition = await db.requisition.create({
    data: {
      orgId,
      requestedById: userId,
      department: data.department,
      currency: data.currency,
      justification: data.justification,
      status: "DRAFT",
      lines: {
        create: data.lines.map((line) => ({
          productId: line.productId || null,
          description: line.description,
          qty: line.qty,
          uom: line.uom,
          targetPrice: line.targetPrice,
        })),
      },
    },
    include: { lines: true },
  })

  await logAudit({ orgId, userId, action: "create", entityType: "Requisition", entityId: requisition.id, after: requisition })
  return requisition
}
