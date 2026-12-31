import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"

interface RecordInspectionParams {
  orgId: string
  userId: string
  type: "INCOMING" | "IN_PROCESS" | "FINAL"
  referenceType: string
  referenceId: string
  planId?: string
  result: "PASS" | "FAIL"
  notes?: string
  supplierId?: string
  productId?: string
  severity?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"
}

/**
 * Records an inspection. A failing inspection automatically opens a
 * Non-Conformance record and — for incoming inspections tied to a supplier —
 * nudges that supplier's quality score down, so supplier scoring reflects
 * real inspection history instead of staying static.
 */
export async function recordInspection(params: RecordInspectionParams) {
  const db = tenantDb(params.orgId)

  const inspection = await db.inspection.create({
    data: {
      orgId: params.orgId,
      planId: params.planId,
      type: params.type,
      referenceType: params.referenceType,
      referenceId: params.referenceId,
      result: params.result,
      inspectedById: params.userId,
      notes: params.notes,
    },
  })

  await logAudit({
    orgId: params.orgId,
    userId: params.userId,
    action: "inspect",
    entityType: "Inspection",
    entityId: inspection.id,
    after: inspection,
  })

  if (params.result === "FAIL") {
    const nonConformance = await db.nonConformance.create({
      data: {
        orgId: params.orgId,
        inspectionId: inspection.id,
        supplierId: params.supplierId,
        productId: params.productId,
        severity: params.severity ?? "MEDIUM",
        description: params.notes || `Failed ${params.type.toLowerCase()} inspection on ${params.referenceType} ${params.referenceId}`,
        status: "OPEN",
      },
    })

    await logAudit({
      orgId: params.orgId,
      userId: params.userId,
      action: "create",
      entityType: "NonConformance",
      entityId: nonConformance.id,
      after: nonConformance,
    })

    if (params.supplierId) {
      const supplier = await db.supplier.findUnique({ where: { id: params.supplierId } })
      if (supplier) {
        await db.supplier.update({
          where: { id: params.supplierId },
          data: { qualityScore: Math.max(0, supplier.qualityScore - 5) },
        })
      }
    }
  }

  return inspection
}
