import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

const IN_TRANSIT_STATUSES = ["PICKUP", "AT_ORIGIN", "IN_TRANSIT", "AT_PORT", "IN_TRANSIT_INLAND"]
const MANUFACTURING_ACTIVE_STATUSES = ["RELEASED", "IN_PROGRESS"] as const
const CUSTOMS_ATTENTION_STATUSES = ["CUSTOMS_QUERY", "INSPECTION_REQUIRED", "AWAITING_PAYMENT"]

export type NetworkTone = "success" | "warning" | "danger" | "neutral"

export interface NetworkStage {
  id: string
  label: string
  count: number
  tone: NetworkTone
  detail: string
  href: string
}

/**
 * Real, live-aggregated counts per supply-chain stage — the data behind the
 * Control Tower's "Supply Chain Network" flow visualization. Every count is
 * derived from the same tables the individual module pages already use, so
 * the numbers on this diagram always match those pages exactly. "Customers"
 * is a structural terminal node only — there is no Customer entity in the
 * schema (Shipment.customerName is free text), so it carries no count.
 */
export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)

  const [suppliers, shipments, warehouses, declarationsNeedingAttention, declarationsOnHold, productionOrders] = await Promise.all([
    db.supplier.findMany({ where: { status: "ACTIVE" }, select: { riskScore: true } }),
    db.shipment.findMany({ select: { status: true, customsStatus: true } }),
    db.warehouse.count(),
    db.customsDeclaration.count({ where: { isCurrentVersion: true, status: { in: ["UNDER_ASSESSMENT", "AWAITING_PAYMENT", "UNDER_REVIEW"] } } }),
    db.customsDeclaration.count({ where: { isCurrentVersion: true, onHold: true } }),
    db.productionOrder.findMany({ where: { status: { in: [...MANUFACTURING_ACTIVE_STATUSES] } }, select: { id: true } }),
  ])

  const avgRiskScore = suppliers.length > 0 ? Math.round(suppliers.reduce((s, sup) => s + sup.riskScore, 0) / suppliers.length) : null
  const supplierTone: NetworkTone = avgRiskScore == null ? "neutral" : avgRiskScore >= 60 ? "danger" : avgRiskScore >= 40 ? "warning" : "success"

  const inTransitCount = shipments.filter((s) => IN_TRANSIT_STATUSES.includes(s.status)).length

  const atCustomsCount = shipments.filter((s) => s.status === "CUSTOMS").length
  const customsExceptions =
    shipments.filter((s) => s.customsStatus && CUSTOMS_ATTENTION_STATUSES.includes(s.customsStatus)).length +
    declarationsNeedingAttention +
    declarationsOnHold
  const customsTone: NetworkTone = customsExceptions > 0 ? "danger" : "success"

  const deliveredCount = shipments.filter((s) => s.status === "DELIVERED").length

  const stages: NetworkStage[] = [
    {
      id: "suppliers",
      label: "Suppliers",
      count: suppliers.length,
      tone: supplierTone,
      detail: avgRiskScore != null ? `Avg risk score ${avgRiskScore}` : "No active suppliers",
      href: "/dashboard/suppliers",
    },
    {
      id: "in-transit",
      label: "In Transit",
      count: inTransitCount,
      tone: inTransitCount > 0 ? "neutral" : "success",
      detail: `${inTransitCount} shipment(s) moving between origin and destination`,
      href: "/dashboard/logistics/shipments",
    },
    {
      id: "customs",
      label: "Customs",
      count: atCustomsCount,
      tone: customsTone,
      detail: customsExceptions > 0 ? `${customsExceptions} exception(s) need action` : "No customs exceptions",
      href: "/dashboard/logistics/customs",
    },
    {
      id: "warehouses",
      label: "Warehouses",
      count: warehouses,
      tone: "neutral",
      detail: `${warehouses} warehouse(s) tracked`,
      href: "/dashboard/warehouses",
    },
    {
      id: "manufacturing",
      label: "Manufacturing",
      count: productionOrders.length,
      tone: "neutral",
      detail: `${productionOrders.length} active production order(s)`,
      href: "/dashboard/manufacturing/production-orders",
    },
    {
      id: "delivered",
      label: "Delivered",
      count: deliveredCount,
      tone: "success",
      detail: `${deliveredCount} shipment(s) delivered`,
      href: "/dashboard/logistics/shipments",
    },
  ]

  return NextResponse.json({ stages })
})
