import { tenantDb } from "@/lib/tenant-db"
import { prisma } from "@/lib/prisma"
import { getRate } from "@/lib/exchange-rates"
import { getStockLevels } from "@/lib/inventory"
import { ApiUserError } from "@/lib/api-auth"
import { logAudit } from "@/lib/audit"

const r2 = (n: number) => Math.round(n * 100) / 100
const r4 = (n: number) => Math.round(n * 10000) / 10000

export async function baseCurrencyOf(orgId: string) {
  const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { currency: true } })
  return org?.currency ?? "USD"
}

/** Net unit price of a PO line (after line discount, before tax) in the PO's currency. */
export function netUnitPrice(line: { unitPrice: unknown; discountPercent?: unknown }) {
  return Number(line.unitPrice) * (1 - Number(line.discountPercent ?? 0) / 100)
}

/**
 * Rate that converts a PO's currency to the base currency: the rate fixed on
 * the PO, else the stored rate for the date. Null when neither is known.
 */
export async function poBaseRate(orgId: string, po: { currency: string; exchangeRate: unknown }, onDate = new Date()) {
  const base = await baseCurrencyOf(orgId)
  if (po.currency === base) return 1
  if (po.exchangeRate != null && Number(po.exchangeRate) > 0) return Number(po.exchangeRate)
  return getRate(orgId, po.currency, base, onDate)
}

export type LandedCostMethod = "VALUE" | "QUANTITY" | "WEIGHT"

export interface LandedAllocation {
  poLineId: string
  productId: string
  description: string
  basis: number
  amount: number
  capitalised: number
  expensed: number
}

/**
 * Spreads a landed cost over a PO's received product lines. The share for
 * goods still in stock raises the product's average cost; the share for goods
 * already issued is charged to cost of sales (recorded as expensedAmount).
 */
export async function allocateLandedCost(params: {
  orgId: string
  userId: string
  poId: string
  description: string
  amount: number
  currency: string
  exchangeRate?: number | null
  method: LandedCostMethod
  shipmentId?: string | null
  freightCostIds?: string[]
}) {
  const db = tenantDb(params.orgId)
  const po = await db.purchaseOrder.findUnique({
    where: { id: params.poId },
    include: {
      lines: { include: { product: { select: { weightKg: true } }, goodsReceiptLines: { select: { qtyReceived: true, unitCost: true } } } },
    },
  })
  if (!po) throw new ApiUserError("Purchase order not found", 404)

  const lines = po.lines.filter((l) => l.productId && Number(l.receivedQty) > 0)
  if (lines.length === 0) throw new ApiUserError("Nothing has been received on this PO yet. Receive the goods first, then add landed costs.", 400)

  const base = await baseCurrencyOf(params.orgId)
  const rate = params.currency === base ? 1 : params.exchangeRate && params.exchangeRate > 0 ? params.exchangeRate : await getRate(params.orgId, params.currency, base)
  if (rate == null) throw new ApiUserError(`No exchange rate from ${params.currency} to ${base}. Enter the rate or add one in Settings.`, 400)
  const poRate = (await poBaseRate(params.orgId, po)) ?? 1

  const bases = lines.map((l) => {
    const qty = Number(l.receivedQty)
    if (params.method === "QUANTITY") return qty
    if (params.method === "WEIGHT") return qty * Number(l.product?.weightKg ?? 0)
    const costed = l.goodsReceiptLines.filter((g) => g.unitCost != null)
    const value = costed.reduce((s, g) => s + Number(g.qtyReceived) * Number(g.unitCost), 0)
    const costedQty = costed.reduce((s, g) => s + Number(g.qtyReceived), 0)
    return value + (qty - costedQty) * netUnitPrice(l) * poRate
  })
  const totalBasis = bases.reduce((s, b) => s + b, 0)
  if (totalBasis <= 0) {
    throw new ApiUserError(params.method === "WEIGHT" ? "The received products have no weight set. Add weights or allocate by value or quantity." : "The received lines have no value to allocate against.", 400)
  }

  const baseAmount = r2(params.amount * rate)
  const shares = bases.map((b) => r2((baseAmount * b) / totalBasis))
  shares[shares.length - 1] = r2(shares[shares.length - 1] + baseAmount - shares.reduce((s, x) => s + x, 0))

  // Split each product's share between stock still on hand and stock already gone.
  const productIds = [...new Set(lines.map((l) => l.productId!))]
  const onHand = await getStockLevels(params.orgId, productIds, undefined, { includeHeld: true })
  const allocations: LandedAllocation[] = []
  const byProduct = new Map<string, { received: number; share: number }>()
  lines.forEach((l, i) => {
    const p = byProduct.get(l.productId!) ?? { received: 0, share: 0 }
    p.received += Number(l.receivedQty)
    p.share += shares[i]
    byProduct.set(l.productId!, p)
  })
  const capitalisedRatio = new Map<string, number>()
  for (const [productId, p] of byProduct) {
    const stock = Math.max(0, Number(onHand.get(productId) ?? 0))
    capitalisedRatio.set(productId, p.received > 0 ? Math.min(1, stock / p.received) : 0)
  }
  lines.forEach((l, i) => {
    const capitalised = r2(shares[i] * (capitalisedRatio.get(l.productId!) ?? 0))
    allocations.push({ poLineId: l.id, productId: l.productId!, description: l.description, basis: r4(bases[i]), amount: shares[i], capitalised, expensed: r2(shares[i] - capitalised) })
  })

  await Promise.all(
    [...byProduct.keys()].map(async (productId) => {
      const stock = Math.max(0, Number(onHand.get(productId) ?? 0))
      const capitalised = allocations.filter((a) => a.productId === productId).reduce((s, a) => s + a.capitalised, 0)
      if (stock <= 0 || capitalised <= 0) return
      const product = await db.product.findUnique({ where: { id: productId }, select: { avgCost: true, cost: true } })
      const avg = Number(product?.avgCost ?? product?.cost ?? 0)
      await db.product.update({ where: { id: productId }, data: { avgCost: r4(avg + capitalised / stock) } })
    })
  )

  const capitalisedAmount = r2(allocations.reduce((s, a) => s + a.capitalised, 0))
  const landed = await db.landedCost.create({
    data: {
      orgId: params.orgId,
      poId: params.poId,
      shipmentId: params.shipmentId ?? null,
      description: params.description,
      method: params.method,
      amount: params.amount,
      currency: params.currency,
      exchangeRate: rate,
      baseAmount,
      capitalisedAmount,
      expensedAmount: r2(baseAmount - capitalisedAmount),
      allocations: allocations as unknown as object,
      createdById: params.userId,
    },
  })
  if (params.freightCostIds?.length) {
    await prisma.freightCost.updateMany({
      where: { id: { in: params.freightCostIds }, landedCostId: null, shipment: { orgId: params.orgId, poId: params.poId } },
      data: { landedCostId: landed.id },
    })
  }
  await logAudit({ orgId: params.orgId, userId: params.userId, action: "landed_cost", entityType: "PurchaseOrder", entityId: params.poId, after: landed })
  return landed
}

/** On-hand quantity and value per product (and per warehouse) at average cost. */
export async function stockValuation(orgId: string, warehouseId?: string) {
  const db = tenantDb(orgId)
  const grouped = await db.inventoryTransaction.groupBy({
    by: ["productId", "warehouseId"],
    where: warehouseId ? { warehouseId } : {},
    _sum: { qty: true },
  })
  const productIds = [...new Set(grouped.map((g) => g.productId))]
  const [products, warehouses] = await Promise.all([
    db.product.findMany({ where: { id: { in: productIds } }, select: { id: true, sku: true, name: true, uom: true, avgCost: true, cost: true, category: { select: { name: true } } } }),
    db.warehouse.findMany({ select: { id: true, name: true } }),
  ])
  const pmap = new Map(products.map((p) => [p.id, p]))
  const wmap = new Map(warehouses.map((w) => [w.id, w.name]))

  const rows = new Map<string, { productId: string; sku: string; name: string; category: string | null; uom: string; qty: number; unitCost: number | null; costSource: "AVERAGE" | "STANDARD" | "NONE"; value: number; warehouses: { warehouseId: string; name: string; qty: number; value: number }[] }>()
  for (const g of grouped) {
    const qty = Number(g._sum.qty ?? 0)
    if (Math.abs(qty) < 0.00005) continue
    const p = pmap.get(g.productId)
    if (!p) continue
    const unitCost = p.avgCost != null ? Number(p.avgCost) : p.cost != null ? Number(p.cost) : null
    const row =
      rows.get(p.id) ??
      { productId: p.id, sku: p.sku, name: p.name, category: p.category?.name ?? null, uom: p.uom, qty: 0, unitCost, costSource: p.avgCost != null ? ("AVERAGE" as const) : p.cost != null ? ("STANDARD" as const) : ("NONE" as const), value: 0, warehouses: [] }
    row.qty = r4(row.qty + qty)
    row.value = r2(row.value + qty * (unitCost ?? 0))
    row.warehouses.push({ warehouseId: g.warehouseId, name: wmap.get(g.warehouseId) ?? "Unknown", qty: r4(qty), value: r2(qty * (unitCost ?? 0)) })
    rows.set(p.id, row)
  }
  const list = [...rows.values()].sort((a, b) => b.value - a.value)
  const byWarehouse = new Map<string, { warehouseId: string; name: string; value: number }>()
  for (const r of list) for (const w of r.warehouses) {
    const x = byWarehouse.get(w.warehouseId) ?? { warehouseId: w.warehouseId, name: w.name, value: 0 }
    x.value = r2(x.value + w.value)
    byWarehouse.set(w.warehouseId, x)
  }
  return {
    currency: await baseCurrencyOf(orgId),
    totalValue: r2(list.reduce((s, r) => s + r.value, 0)),
    uncosted: list.filter((r) => r.costSource === "NONE").length,
    rows: list,
    warehouses: [...byWarehouse.values()].sort((a, b) => b.value - a.value),
  }
}
