import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { getStockLevels, postInventoryTransaction } from "@/lib/inventory"
import type { IssueMaterialsInput, CompleteProductionOrderInput, CompleteOperationInput } from "@/lib/validations/manufacturing"

export class ManufacturingError extends Error {}

/** e.g. "MO-00001" — kept distinct from Purchase Order numbers ("PO-...") to avoid confusion between the two. */
export async function nextProductionOrderNumber(orgId: string) {
  const db = tenantDb(orgId)
  const count = await db.productionOrder.count()
  return `MO-${String(count + 1).padStart(5, "0")}`
}

/**
 * Copies a routing's steps onto a production order as operations — the
 * "generated automatically from the routing" list, not something typed by
 * hand each time. No-op if the routing has no steps.
 */
export async function generateOperationsFromRouting(orgId: string, productionOrderId: string, routingId: string) {
  const db = tenantDb(orgId)
  const routing = await db.routing.findUnique({ where: { id: routingId }, include: { steps: { orderBy: { stepOrder: "asc" } } } })
  if (!routing || routing.steps.length === 0) return []

  await db.productionOrderOperation.createMany({
    data: routing.steps.map((step) => ({
      productionOrderId,
      stepOrder: step.stepOrder,
      workCenterId: step.workCenterId,
      description: step.description,
      standardMinutes: step.standardMinutes,
    })),
  })

  return db.productionOrderOperation.findMany({ where: { productionOrderId }, orderBy: { stepOrder: "asc" } })
}

/**
 * Simple sequential scheduling: sums each operation's standardMinutes and
 * adds/subtracts that from the given date. Deliberately not a real
 * finite-capacity scheduler — it doesn't check work-center calendars,
 * shift hours, or whether two operations could run in parallel; it's a
 * single honest estimate of total routing duration.
 */
export function computeForwardSchedule(startDate: Date, operations: { standardMinutes: number | null }[]) {
  const totalMinutes = operations.reduce((sum, op) => sum + (op.standardMinutes ?? 0), 0)
  return new Date(startDate.getTime() + totalMinutes * 60_000)
}

export function computeBackwardSchedule(completionDate: Date, operations: { standardMinutes: number | null }[]) {
  const totalMinutes = operations.reduce((sum, op) => sum + (op.standardMinutes ?? 0), 0)
  return new Date(completionDate.getTime() - totalMinutes * 60_000)
}

/** Per-component requirement vs. current stock for a candidate production order. */
export async function checkMaterialAvailability(orgId: string, bomId: string, qty: number, warehouseId: string) {
  const db = tenantDb(orgId)
  const bom = await db.bOM.findUnique({ where: { id: bomId }, include: { components: { include: { componentProduct: true } } } })
  if (!bom) throw new Error("BOM not found")

  // One batched query for all components instead of one getStockLevel() round trip per component.
  const stockByProduct = await getStockLevels(orgId, bom.components.map((c) => c.componentProductId), warehouseId)

  const lines = bom.components.map((c) => {
    const required = Number(c.qtyPer) * qty
    const available = stockByProduct.get(c.componentProductId) ?? 0
    return {
      componentProductId: c.componentProductId,
      sku: c.componentProduct.sku,
      name: c.componentProduct.name,
      required,
      available,
      shortfall: Math.max(0, required - available),
    }
  })

  return { bomId, qty, lines, hasShortfall: lines.some((l) => l.shortfall > 0) }
}

/**
 * Issues materials for a production order (decrements component inventory).
 * When `detail.lines` is given, each line's actual qty/lot/batch/serial/scrap
 * is recorded as provided (partial or over-issue allowed, matching real
 * shop-floor variance); otherwise every BOM component is issued at exactly
 * its computed qty with no traceability fields, same as before.
 */
export async function issueMaterialsForOrder(orgId: string, userId: string, productionOrderId: string, detail?: IssueMaterialsInput) {
  const db = tenantDb(orgId)
  const order = await db.productionOrder.findUnique({
    where: { id: productionOrderId },
    include: { bom: { include: { components: true } } },
  })
  if (!order) throw new ManufacturingError("Production order not found")
  if (order.status !== "RELEASED") throw new ManufacturingError("Only a released production order can have materials issued")

  const linesByComponent = new Map((detail?.lines ?? []).map((l) => [l.componentProductId, l]))

  for (const component of order.bom.components) {
    const override = linesByComponent.get(component.componentProductId)
    const qtyIssued = override?.qtyIssued ?? Number(component.qtyPer) * Number(order.qty)
    const scrapQty = override?.scrapQty ?? 0

    await db.materialIssue.create({
      data: {
        productionOrderId,
        componentProductId: component.componentProductId,
        qtyIssued,
        lotNumber: override?.lotNumber || null,
        batchNumber: override?.batchNumber || null,
        serialNumber: override?.serialNumber || null,
        scrapQty,
        scrapReason: override?.scrapReason || null,
      },
    })

    if (qtyIssued > 0) {
      await postInventoryTransaction({
        orgId,
        userId,
        productId: component.componentProductId,
        warehouseId: order.warehouseId,
        type: "ISSUE",
        qty: -qtyIssued,
        referenceType: "ProductionOrder",
        referenceId: productionOrderId,
        notes: `Material issue for production order ${order.orderNumber ?? productionOrderId}`,
      })
    }
  }

  const updated = await db.productionOrder.update({ where: { id: productionOrderId }, data: { status: "IN_PROGRESS" } })
  await logAudit({ orgId, userId, action: "issue_materials", entityType: "ProductionOrder", entityId: productionOrderId, after: updated })

  return updated
}

/** Marks an operation as started (records startedAt). */
export async function startOperation(orgId: string, userId: string, operationId: string) {
  const db = tenantDb(orgId)
  const operation = await db.productionOrderOperation.findUnique({ where: { id: operationId } })
  if (!operation) throw new ManufacturingError("Operation not found")

  const updated = await db.productionOrderOperation.update({
    where: { id: operationId },
    data: { status: "IN_PROGRESS", startedAt: new Date() },
  })
  await logAudit({ orgId, userId, action: "start_operation", entityType: "ProductionOrderOperation", entityId: operationId, after: updated })
  return updated
}

/**
 * Completes an operation, recording actual time. If the operation requires
 * a quality inspection, it can only be marked DONE with qualityStatus PASS
 * — a soft gate implemented here, not a separate checklist/inspection-plan
 * workflow.
 */
export async function completeOperation(orgId: string, userId: string, operationId: string, data: CompleteOperationInput) {
  const db = tenantDb(orgId)
  const operation = await db.productionOrderOperation.findUnique({ where: { id: operationId } })
  if (!operation) throw new ManufacturingError("Operation not found")

  if (operation.qualityInspectionRequired && data.qualityStatus !== "PASS") {
    const updated = await db.productionOrderOperation.update({
      where: { id: operationId },
      data: {
        actualMinutes: data.actualMinutes,
        setupMinutes: data.setupMinutes,
        downtimeMinutes: data.downtimeMinutes,
        qualityStatus: data.qualityStatus ?? "FAIL",
        qualityNotes: data.qualityNotes,
      },
    })
    await logAudit({ orgId, userId, action: "fail_operation_quality", entityType: "ProductionOrderOperation", entityId: operationId, after: updated })
    throw new ManufacturingError(
      data.qualityStatus === "FAIL"
        ? "Quality inspection failed — operation cannot be marked done"
        : "This operation requires a passed quality inspection before it can be marked done"
    )
  }

  const updated = await db.productionOrderOperation.update({
    where: { id: operationId },
    data: {
      status: "DONE",
      completedAt: new Date(),
      actualMinutes: data.actualMinutes,
      setupMinutes: data.setupMinutes,
      downtimeMinutes: data.downtimeMinutes,
      qualityStatus: operation.qualityInspectionRequired ? "PASS" : data.qualityStatus,
      qualityNotes: data.qualityNotes,
    },
  })
  await logAudit({ orgId, userId, action: "complete_operation", entityType: "ProductionOrderOperation", entityId: operationId, after: updated })
  return updated
}

/**
 * Completes a production order: credits finished-good inventory (net of
 * scrap) plus any declared by-products, and records traceability fields.
 */
export async function completeProductionOrder(
  orgId: string,
  userId: string,
  productionOrderId: string,
  scrapQty = 0,
  detail?: Omit<CompleteProductionOrderInput, "scrapQty">
) {
  const db = tenantDb(orgId)
  const order = await db.productionOrder.findUnique({ where: { id: productionOrderId }, include: { bom: { include: { byProducts: true } } } })
  if (!order) throw new ManufacturingError("Production order not found")
  if (order.status !== "IN_PROGRESS") throw new ManufacturingError("Only an in-progress production order can be completed")

  const goodQty = Number(order.qty) - scrapQty
  if (goodQty < 0) throw new ManufacturingError("Scrap qty cannot exceed the order qty")

  const finishedGoodsWarehouseId = order.finishedGoodsWarehouseId ?? order.warehouseId

  if (goodQty > 0) {
    // Finished goods carry the cost of the materials issued to the order
    // (scrap included), spread over the good units.
    const issued = await db.inventoryTransaction.findMany({
      where: { referenceType: "ProductionOrder", referenceId: productionOrderId, type: "ISSUE" },
      select: { qty: true, unitCost: true },
    })
    const materialCost = issued.reduce((sum, t) => sum + -Number(t.qty) * Number(t.unitCost ?? 0), 0)
    await postInventoryTransaction({
      orgId,
      userId,
      productId: order.productId,
      warehouseId: finishedGoodsWarehouseId,
      type: "RECEIPT",
      qty: goodQty,
      unitCost: materialCost > 0 ? Math.round((materialCost / goodQty) * 10000) / 10000 : undefined,
      referenceType: "ProductionOrder",
      referenceId: productionOrderId,
      notes: `Production receipt (${scrapQty > 0 ? `${scrapQty} scrapped` : "no scrap"})${detail?.finishedGoodsBatchNumber ? ` — batch ${detail.finishedGoodsBatchNumber}` : ""}`,
    })
  }

  for (const byProduct of order.bom.byProducts) {
    const byProductQty = Number(byProduct.qtyPer) * Number(order.qty)
    if (byProductQty <= 0) continue
    await postInventoryTransaction({
      orgId,
      userId,
      productId: byProduct.productId,
      warehouseId: finishedGoodsWarehouseId,
      type: "RECEIPT",
      qty: byProductQty,
      referenceType: "ProductionOrder",
      referenceId: productionOrderId,
      notes: `By-product from production order ${order.orderNumber ?? productionOrderId}`,
    })
  }

  const updated = await db.productionOrder.update({
    where: { id: productionOrderId },
    data: {
      status: "COMPLETED",
      scrapQty,
      finishedGoodsBatchNumber: detail?.finishedGoodsBatchNumber || null,
      finishedGoodsLotNumber: detail?.finishedGoodsLotNumber || null,
      serialNumberRangeStart: detail?.serialNumberRangeStart || null,
      serialNumberRangeEnd: detail?.serialNumberRangeEnd || null,
      manufacturingDate: detail?.manufacturingDate ? new Date(detail.manufacturingDate) : null,
      expiryDate: detail?.expiryDate ? new Date(detail.expiryDate) : null,
    },
  })

  await logAudit({
    orgId,
    userId,
    action: "complete",
    entityType: "ProductionOrder",
    entityId: productionOrderId,
    after: { goodQty, scrapQty, byProductsCredited: order.bom.byProducts.length },
  })

  return updated
}

/**
 * Estimated cost from the BOM (material) and routing (labor/machine time ×
 * work-center rates); actual cost from what was really issued/logged. No
 * overhead allocation — this app has no overhead-rate concept to compute
 * one honestly, so overhead is always 0 rather than a made-up number.
 */
export async function computeProductionOrderCost(orgId: string, productionOrderId: string) {
  const db = tenantDb(orgId)
  const order = await db.productionOrder.findUnique({
    where: { id: productionOrderId },
    include: {
      bom: { include: { components: { include: { componentProduct: true } } } },
      materialIssues: { include: { componentProduct: true } },
      operations: { include: { workCenter: true } },
    },
  })
  if (!order) throw new ManufacturingError("Production order not found")

  const estimatedMaterialCost = order.bom.components.reduce((sum, c) => {
    const unitCost = c.componentProduct.cost != null ? Number(c.componentProduct.cost) : 0
    return sum + unitCost * Number(c.qtyPer) * Number(order.qty)
  }, 0)

  const actualMaterialCost = order.materialIssues.reduce((sum, mi) => {
    const unitCost = mi.componentProduct.cost != null ? Number(mi.componentProduct.cost) : 0
    return sum + unitCost * Number(mi.qtyIssued)
  }, 0)

  let estimatedLaborCost = 0
  let estimatedMachineCost = 0
  let actualLaborCost = 0
  let actualMachineCost = 0

  for (const op of order.operations) {
    const laborRate = op.workCenter.laborRatePerHour != null ? Number(op.workCenter.laborRatePerHour) : 0
    const machineRate = op.workCenter.machineRatePerHour != null ? Number(op.workCenter.machineRatePerHour) : 0
    const standardHours = (op.standardMinutes ?? 0) / 60
    estimatedLaborCost += laborRate * standardHours
    estimatedMachineCost += machineRate * standardHours

    if (op.actualMinutes != null) {
      const actualHours = op.actualMinutes / 60
      actualLaborCost += laborRate * actualHours
      actualMachineCost += machineRate * actualHours
    }
  }

  const estimatedTotal = estimatedMaterialCost + estimatedLaborCost + estimatedMachineCost
  const actualTotal = actualMaterialCost + actualLaborCost + actualMachineCost
  const hasActuals = order.materialIssues.length > 0 || order.operations.some((op) => op.actualMinutes != null)

  return {
    estimated: {
      materialCost: estimatedMaterialCost,
      laborCost: estimatedLaborCost,
      machineCost: estimatedMachineCost,
      overheadCost: 0,
      total: estimatedTotal,
    },
    actual: hasActuals
      ? { materialCost: actualMaterialCost, laborCost: actualLaborCost, machineCost: actualMachineCost, overheadCost: 0, total: actualTotal }
      : null,
    variance: hasActuals ? actualTotal - estimatedTotal : null,
  }
}

/** Basic MRP: net material requirements across all open production orders vs. current stock. */
export async function calculateMrp(orgId: string) {
  const db = tenantDb(orgId)
  const openOrders = await db.productionOrder.findMany({
    where: { status: { in: ["RELEASED", "IN_PROGRESS"] } },
    include: { bom: { include: { components: { include: { componentProduct: true } } } } },
  })

  const requirementByComponent = new Map<string, { sku: string; name: string; required: number }>()
  for (const order of openOrders) {
    for (const component of order.bom.components) {
      const qtyNeeded = Number(component.qtyPer) * Number(order.qty)
      const existing = requirementByComponent.get(component.componentProductId)
      if (existing) {
        existing.required += qtyNeeded
      } else {
        requirementByComponent.set(component.componentProductId, {
          sku: component.componentProduct.sku,
          name: component.componentProduct.name,
          required: qtyNeeded,
        })
      }
    }
  }

  // One batched query for every required component instead of one getStockLevel() round trip each.
  const stockByProduct = await getStockLevels(orgId, [...requirementByComponent.keys()])
  const results = [...requirementByComponent.entries()].map(([productId, req]) => {
    const available = stockByProduct.get(productId) ?? 0
    return { productId, ...req, available, shortfall: Math.max(0, req.required - available) }
  })

  return results.sort((a, b) => b.shortfall - a.shortfall)
}
