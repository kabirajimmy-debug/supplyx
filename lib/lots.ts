import { tenantDb } from "@/lib/tenant-db"

const startOfToday = () => {
  const d = new Date()
  d.setUTCHours(0, 0, 0, 0)
  return d
}

export interface LotBalance {
  lotNumber: string | null
  expiryDate: Date | null
  qty: number
}

/** Available quantity per lot of a product in a warehouse, first-expiring first (no-expiry lots, then unlotted stock, last). */
export async function lotBalances(orgId: string, productId: string, warehouseId: string): Promise<LotBalance[]> {
  const rows = await tenantDb(orgId).inventoryTransaction.groupBy({
    by: ["lotNumber"],
    where: { productId, warehouseId, stockStatus: "AVAILABLE" },
    _sum: { qty: true },
    _min: { expiryDate: true },
  })
  return rows
    .map((r) => ({ lotNumber: r.lotNumber, expiryDate: r._min.expiryDate, qty: Number(r._sum.qty ?? 0) }))
    .filter((r) => r.qty > 0.00005)
    .sort((a, b) => {
      if (!a.lotNumber !== !b.lotNumber) return a.lotNumber ? -1 : 1
      if (a.expiryDate && b.expiryDate) return a.expiryDate.getTime() - b.expiryDate.getTime() || (a.lotNumber ?? "").localeCompare(b.lotNumber ?? "")
      if (a.expiryDate || b.expiryDate) return a.expiryDate ? -1 : 1
      return (a.lotNumber ?? "").localeCompare(b.lotNumber ?? "")
    })
}

export class LotError extends Error {}

/**
 * Picks lots first-expiry-first-out for an issue. Expired lots are never
 * picked. A requested lot is used on its own and must hold enough.
 */
export async function pickLots(orgId: string, productId: string, warehouseId: string, qty: number, opts: { productName: string; lotNumber?: string | null }) {
  const today = startOfToday()
  const lots = await lotBalances(orgId, productId, warehouseId)
  const usable = lots.filter((l) => !l.expiryDate || l.expiryDate >= today)
  if (opts.lotNumber) {
    const lot = lots.find((l) => l.lotNumber === opts.lotNumber)
    if (!lot) throw new LotError(`${opts.productName}: lot ${opts.lotNumber} has no available stock in this warehouse`)
    if (lot.expiryDate && lot.expiryDate < today) throw new LotError(`${opts.productName}: lot ${opts.lotNumber} expired on ${lot.expiryDate.toISOString().slice(0, 10)}`)
    if (lot.qty + 1e-9 < qty) throw new LotError(`${opts.productName}: lot ${opts.lotNumber} only has ${lot.qty}`)
    return [{ lotNumber: lot.lotNumber, expiryDate: lot.expiryDate, qty }]
  }
  const picks: LotBalance[] = []
  let left = qty
  for (const l of usable) {
    if (left <= 1e-9) break
    const take = Math.min(l.qty, left)
    picks.push({ lotNumber: l.lotNumber, expiryDate: l.expiryDate, qty: Math.round(take * 10000) / 10000 })
    left -= take
  }
  if (left > 1e-9) {
    const expired = lots.filter((l) => l.expiryDate && l.expiryDate < today).reduce((s, l) => s + l.qty, 0)
    throw new LotError(`${opts.productName}: only ${Math.round((qty - left) * 10000) / 10000} in date${expired > 0 ? ` (${expired} more is expired and can't be shipped)` : ""}`)
  }
  return picks
}

/** Lot-level stock with expiry, for the expiry report. */
export async function lotReport(orgId: string, opts: { warehouseId?: string; withinDays?: number }) {
  const db = tenantDb(orgId)
  const rows = await db.inventoryTransaction.groupBy({
    by: ["productId", "warehouseId", "lotNumber", "stockStatus"],
    where: { OR: [{ lotNumber: { not: null } }, { expiryDate: { not: null } }], ...(opts.warehouseId ? { warehouseId: opts.warehouseId } : {}) },
    _sum: { qty: true },
    _min: { expiryDate: true },
  })
  const positive = rows.filter((r) => Number(r._sum.qty ?? 0) > 0.00005)
  const [products, warehouses] = await Promise.all([
    db.product.findMany({ where: { id: { in: [...new Set(positive.map((r) => r.productId))] } }, select: { id: true, sku: true, name: true, uom: true, avgCost: true, cost: true } }),
    db.warehouse.findMany({ select: { id: true, name: true } }),
  ])
  const pmap = new Map(products.map((p) => [p.id, p]))
  const wmap = new Map(warehouses.map((w) => [w.id, w.name]))
  const today = startOfToday().getTime()
  const list = positive
    .map((r) => {
      const p = pmap.get(r.productId)
      const expiry = r._min.expiryDate
      const daysLeft = expiry ? Math.floor((expiry.getTime() - today) / 86_400_000) : null
      const qty = Number(r._sum.qty ?? 0)
      return {
        productId: r.productId,
        sku: p?.sku ?? "",
        name: p?.name ?? "Unknown product",
        uom: p?.uom ?? "",
        warehouseId: r.warehouseId,
        warehouse: wmap.get(r.warehouseId) ?? "Unknown",
        lotNumber: r.lotNumber,
        status: r.stockStatus,
        expiryDate: expiry,
        daysLeft,
        qty,
        value: Math.round(qty * Number(p?.avgCost ?? p?.cost ?? 0) * 100) / 100,
      }
    })
    .filter((r) => opts.withinDays == null || (r.daysLeft != null && r.daysLeft <= opts.withinDays))
    .sort((a, b) => (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9) || a.name.localeCompare(b.name))
  return {
    rows: list,
    expired: list.filter((r) => r.daysLeft != null && r.daysLeft < 0).length,
    expiringIn30: list.filter((r) => r.daysLeft != null && r.daysLeft >= 0 && r.daysLeft <= 30).length,
    quarantined: list.filter((r) => r.status === "QUARANTINE").length,
  }
}
