import { tenantDb } from "@/lib/tenant-db"

export type RiskLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"

export interface RiskItem {
  dimension: string
  level: RiskLevel
  subject: string
  detail: string
  entityType: string
  entityId: string
}

function scoreLevel(value: number, [medium, high, critical]: [number, number, number], higherIsWorse = true): RiskLevel {
  const v = higherIsWorse ? value : -value
  const [m, h, c] = higherIsWorse ? [medium, high, critical] : [-medium, -high, -critical]
  if (v >= c) return "CRITICAL"
  if (v >= h) return "HIGH"
  if (v >= m) return "MEDIUM"
  return "LOW"
}

/**
 * Every risk item is computed live from real records, not manually entered.
 * Thresholds below are fixed constants for v1 — making them admin-editable
 * per org is a reasonable next step, not built here.
 */
export async function computeRiskItems(orgId: string): Promise<RiskItem[]> {
  const db = tenantDb(orgId)

  const [suppliers, contracts, shipments, products, inventoryRows] = await Promise.all([
    db.supplier.findMany({ where: { status: "ACTIVE" } }),
    db.contract.findMany({ where: { status: "ACTIVE" } }),
    db.shipment.findMany({ where: { status: { not: "DELIVERED" } } }),
    db.product.findMany({ where: { status: "ACTIVE" }, include: { supplier: true } }),
    db.inventoryTransaction.groupBy({ by: ["productId"], _sum: { qty: true } }),
  ])

  const stockMap = new Map(inventoryRows.map((r) => [r.productId, Number(r._sum.qty ?? 0)]))
  const items: RiskItem[] = []
  const now = Date.now()
  const dayMs = 86_400_000

  for (const s of suppliers) {
    const worstScore = Math.min(s.deliveryScore, s.qualityScore)
    const level = scoreLevel(worstScore, [70, 50, 30], false)
    if (level !== "LOW") {
      items.push({
        dimension: "Supplier delay/quality",
        level,
        subject: s.name,
        detail: `Quality ${s.qualityScore}, Delivery ${s.deliveryScore}`,
        entityType: "Supplier",
        entityId: s.id,
      })
    }
  }

  for (const p of products) {
    if (!p.supplier) continue
    if (p.supplier.qualityScore < 50 || p.supplier.deliveryScore < 50) {
      items.push({
        dimension: "Single-source supplier",
        level: "HIGH",
        subject: p.name,
        detail: `Sole supplier ${p.supplier.name} has a weak performance score`,
        entityType: "Product",
        entityId: p.id,
      })
    }
  }

  for (const p of products) {
    const onHand = stockMap.get(p.id) ?? 0
    if (onHand <= 0) {
      items.push({ dimension: "Stockout", level: "HIGH", subject: p.name, detail: "Zero stock on hand", entityType: "Product", entityId: p.id })
    } else if (p.reorderPoint != null && onHand <= p.reorderPoint) {
      items.push({
        dimension: "Stockout",
        level: "MEDIUM",
        subject: p.name,
        detail: `${onHand} on hand, at/below reorder point ${p.reorderPoint}`,
        entityType: "Product",
        entityId: p.id,
      })
    } else if (p.safetyStock != null && onHand > p.safetyStock * 3) {
      items.push({
        dimension: "Excess inventory",
        level: "MEDIUM",
        subject: p.name,
        detail: `${onHand} on hand, well above safety stock ${p.safetyStock}`,
        entityType: "Product",
        entityId: p.id,
      })
    }
  }

  for (const s of shipments) {
    if (s.status === "CUSTOMS") {
      items.push({ dimension: "Shipment/customs delay", level: "MEDIUM", subject: `Shipment ${s.id.slice(-6)}`, detail: "Held at customs", entityType: "Shipment", entityId: s.id })
    }
    if (s.eta && s.eta.getTime() < now) {
      const daysLate = Math.round((now - s.eta.getTime()) / dayMs)
      items.push({
        dimension: "Shipment/customs delay",
        level: scoreLevel(daysLate, [3, 7, 14]),
        subject: `Shipment ${s.id.slice(-6)}`,
        detail: `${daysLate} day(s) past ETA`,
        entityType: "Shipment",
        entityId: s.id,
      })
    }
  }

  for (const c of contracts) {
    const daysToExpiry = Math.round((c.endDate.getTime() - now) / dayMs)
    if (daysToExpiry <= 60) {
      items.push({
        dimension: "Contract expiry",
        level: scoreLevel(60 - daysToExpiry, [30, 45, 60]),
        subject: c.title,
        detail: daysToExpiry >= 0 ? `Expires in ${daysToExpiry} day(s)` : `Expired ${-daysToExpiry} day(s) ago`,
        entityType: "Contract",
        entityId: c.id,
      })
    }
  }

  const order: RiskLevel[] = ["CRITICAL", "HIGH", "MEDIUM", "LOW"]
  items.sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level))
  return items
}

export function summarizeRiskTotals(items: RiskItem[]) {
  return {
    critical: items.filter((i) => i.level === "CRITICAL").length,
    high: items.filter((i) => i.level === "HIGH").length,
    medium: items.filter((i) => i.level === "MEDIUM").length,
    low: items.filter((i) => i.level === "LOW").length,
  }
}
