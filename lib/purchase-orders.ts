import { tenantDb } from "@/lib/tenant-db"
import { getRate } from "@/lib/exchange-rates"
import { optionalDate } from "@/lib/commerce"
import type { PurchaseOrderInput } from "@/lib/validations/purchase-order"

/** Prisma data for the PO header fields shared by create and update. */
export function poHeaderData(data: PurchaseOrderInput) {
  return {
    supplierId: data.supplierId,
    incoterms: data.incoterms || null,
    currency: data.currency,
    isBlanket: data.isBlanket,
    orderDate: optionalDate(data.orderDate),
    requestedDeliveryDate: optionalDate(data.requestedDeliveryDate),
    deliveryWarehouseId: data.deliveryWarehouseId || null,
    deliveryAddress: data.deliveryAddress || null,
    incotermLocation: data.incotermLocation || null,
    paymentTerms: data.paymentTerms || null,
    buyerContactName: data.buyerContactName || null,
    buyerContactEmail: data.buyerContactEmail || null,
    supplierReference: data.supplierReference || null,
    contractId: data.contractId || null,
    shippingCost: data.shippingCost ?? null,
    notes: data.notes || null,
    termsAndConditions: data.termsAndConditions || null,
  }
}

export function poLinesData(lines: PurchaseOrderInput["lines"]) {
  return lines.map((line) => ({
    productId: line.productId || null,
    description: line.description,
    qty: line.qty,
    unitPrice: line.unitPrice,
    uom: line.uom || null,
    discountPercent: line.discountPercent ?? null,
    taxRatePercent: line.taxRatePercent ?? null,
    requestedDate: optionalDate(line.requestedDate),
  }))
}

/** Exchange rate to store on a PO: the one given, else the stored rate for the order date, else null. */
export async function resolvePoExchangeRate(orgId: string, baseCurrency: string, data: PurchaseOrderInput) {
  if (data.exchangeRate) return data.exchangeRate
  return getRate(orgId, data.currency, baseCurrency, optionalDate(data.orderDate) ?? new Date())
}

export interface ContractPriceCheck {
  poLineDescription: string
  productId: string
  contractId: string
  contractTitle: string
  contractNumber: string | null
  contractPrice: number
  orderedPrice: number
  differencePercent: number
  currencyMismatch: boolean
  outsideQuantityRange: boolean
}

/**
 * Compare PO line prices with the agreed prices on the supplier's active
 * contracts (the PO's own contract first). Returns only deviations, so an
 * empty list means every contracted product is priced as agreed.
 */
export async function checkContractPrices(
  orgId: string,
  po: { supplierId: string; contractId: string | null; currency: string; lines: { description: string; productId: string | null; unitPrice: unknown; qty: unknown }[] }
): Promise<ContractPriceCheck[]> {
  const productIds = [...new Set(po.lines.map((l) => l.productId).filter((id): id is string => !!id))]
  if (productIds.length === 0) return []

  const now = new Date()
  const contracts = await tenantDb(orgId).contract.findMany({
    where: {
      supplierId: po.supplierId,
      OR: [{ id: po.contractId ?? "__none" }, { status: "ACTIVE", startDate: { lte: now }, endDate: { gte: now } }],
    },
    include: { items: { where: { productId: { in: productIds } } } },
  })
  // The PO's own contract wins over any other active contract.
  contracts.sort((a, b) => (a.id === po.contractId ? -1 : b.id === po.contractId ? 1 : 0))

  const results: ContractPriceCheck[] = []
  for (const line of po.lines) {
    if (!line.productId) continue
    for (const contract of contracts) {
      const item = contract.items.find((i) => i.productId === line.productId)
      if (!item) continue
      const contractPrice = Number(item.unitPrice)
      const orderedPrice = Number(line.unitPrice)
      const qty = Number(line.qty)
      const currencyMismatch = !!contract.currency && contract.currency !== po.currency
      const outsideQuantityRange =
        (item.minQty !== null && qty < Number(item.minQty)) || (item.maxQty !== null && qty > Number(item.maxQty))
      const differencePercent = contractPrice > 0 ? ((orderedPrice - contractPrice) / contractPrice) * 100 : 0
      if (Math.abs(differencePercent) >= 0.01 || currencyMismatch || outsideQuantityRange) {
        results.push({
          poLineDescription: line.description,
          productId: line.productId,
          contractId: contract.id,
          contractTitle: contract.title,
          contractNumber: contract.contractNumber,
          contractPrice,
          orderedPrice,
          differencePercent: Math.round(differencePercent * 100) / 100,
          currencyMismatch,
          outsideQuantityRange,
        })
      }
      break // first matching contract only
    }
  }
  return results
}
