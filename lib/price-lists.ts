import { tenantDb } from "@/lib/tenant-db"
import { ApiUserError } from "@/lib/api-auth"
import type { PriceListInput } from "@/lib/validations/price-list"

const day = (v?: string | null) => (v ? new Date(`${v.slice(0, 10)}T00:00:00.000Z`) : null)

export async function savePriceList(orgId: string, id: string | null, data: PriceListInput) {
  const db = tenantDb(orgId)
  const seen = new Set<string>()
  for (const i of data.items) {
    const k = `${i.productId}:${i.minQty}`
    if (seen.has(k)) throw new ApiUserError("The same product and minimum quantity appear twice", 400)
    seen.add(k)
  }
  const clash = await db.priceList.findFirst({ where: { name: data.name, ...(id ? { id: { not: id } } : {}) }, select: { id: true } })
  if (clash) throw new ApiUserError(`A price list called ${data.name} already exists`, 409)
  const fields = { name: data.name, currency: data.currency.toUpperCase(), active: data.active, validFrom: day(data.validFrom), validTo: day(data.validTo), notes: data.notes || null }
  const items = data.items.map((i) => ({ productId: i.productId, minQty: i.minQty, unitPrice: i.unitPrice, discountPercent: i.discountPercent ?? null }))
  const list = id
    ? await db.priceList.update({ where: { id }, data: { ...fields, items: { deleteMany: {}, create: items } } })
    : await db.priceList.create({ data: { orgId, ...fields, items: { create: items } } })
  // Customers on this list: exactly the ones given.
  await db.customer.updateMany({ where: { priceListId: list.id, id: { notIn: data.customerIds } }, data: { priceListId: null } })
  if (data.customerIds.length) await db.customer.updateMany({ where: { id: { in: data.customerIds } }, data: { priceListId: list.id } })
  return list
}

/** The customer's active price list (within its dates) with its prices, or null. */
export async function customerPrices(orgId: string, customerId: string) {
  const db = tenantDb(orgId)
  const customer = await db.customer.findUnique({ where: { id: customerId }, select: { priceListId: true } })
  if (!customer?.priceListId) return null
  const now = new Date()
  const list = await db.priceList.findUnique({ where: { id: customer.priceListId }, include: { items: true } })
  if (!list || !list.active || (list.validFrom && list.validFrom > now) || (list.validTo && list.validTo < new Date(now.getTime() - 86_400_000))) return null
  return {
    id: list.id,
    name: list.name,
    currency: list.currency,
    items: list.items.map((i) => ({ productId: i.productId, minQty: Number(i.minQty), unitPrice: Number(i.unitPrice), discountPercent: i.discountPercent != null ? Number(i.discountPercent) : null })),
  }
}
