import { randomBytes } from "node:crypto"
import { prisma } from "@/lib/prisma"
import { tenantDb } from "@/lib/tenant-db"
import { ApiUserError } from "@/lib/api-auth"
import { payableAmount } from "@/lib/supplier-invoices"

/**
 * Supplier portal: a secret link per supplier (no login), the same model as
 * RFQ invite links. The token is the whole authentication, so it is long and
 * random, can be revoked by regenerating it, and every lookup is scoped to
 * that one supplier and its organisation.
 */

export function newPortalToken() {
  return randomBytes(32).toString("base64url")
}

export async function supplierByToken(token: string) {
  if (!token || token.length < 32) return null
  const supplier = await prisma.supplier.findFirst({ where: { portalToken: token }, select: { id: true, name: true, orgId: true, org: { select: { name: true, currency: true } } } })
  return supplier
}

const OPEN_PO = ["APPROVED", "SENT", "PARTIALLY_RECEIVED"]

export async function portalOverview(token: string) {
  const supplier = await supplierByToken(token)
  if (!supplier) return null
  const db = tenantDb(supplier.orgId)
  const since = new Date(Date.now() - 120 * 86_400_000)
  const [pos, invoices] = await Promise.all([
    db.purchaseOrder.findMany({
      where: { supplierId: supplier.id, OR: [{ status: { in: OPEN_PO as never } }, { status: "RECEIVED", updatedAt: { gte: since } }] },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true, poNumber: true, status: true, currency: true, createdAt: true, requestedDeliveryDate: true, promisedDeliveryDate: true, acknowledgedAt: true, acknowledgementRef: true,
        deliveryWarehouse: { select: { name: true, address: true, city: true, country: true } },
        lines: { select: { id: true, description: true, qty: true, uom: true, unitPrice: true, receivedQty: true } },
        shippingNotices: { orderBy: { createdAt: "desc" }, select: { id: true, reference: true, shipDate: true, expectedDate: true, carrierName: true, trackingNumber: true, status: true, lines: true, createdAt: true } },
      },
    }),
    db.supplierInvoice.findMany({
      where: { supplierId: supplier.id, type: "INVOICE", createdAt: { gte: new Date(Date.now() - 365 * 86_400_000) } },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { id: true, invoiceNumber: true, amount: true, withholdingTaxAmount: true, amountPaid: true, currency: true, status: true, dueDate: true, invoiceDate: true, createdAt: true, submittedViaPortal: true, po: { select: { poNumber: true } } },
    }),
  ])
  return {
    supplier: { name: supplier.name },
    buyer: supplier.org.name,
    purchaseOrders: pos,
    invoices: invoices.map((i) => ({ ...i, payable: payableAmount(i), outstanding: Math.max(0, payableAmount(i) - Number(i.amountPaid)) })),
  }
}

async function notifyTeam(orgId: string, message: string, type: string) {
  const db = tenantDb(orgId)
  const users = await db.user.findMany({ where: { status: "active", carrierId: null }, select: { id: true }, take: 50 })
  if (users.length) await db.notification.createMany({ data: users.map((u) => ({ orgId, userId: u.id, type, message })) })
}

async function ownPo(token: string, poId: string) {
  const supplier = await supplierByToken(token)
  if (!supplier) throw new ApiUserError("Link not valid", 404)
  const po = await tenantDb(supplier.orgId).purchaseOrder.findUnique({ where: { id: poId }, include: { lines: true } })
  if (!po || po.supplierId !== supplier.id) throw new ApiUserError("Purchase order not found", 404)
  return { supplier, po }
}

const day = (v?: string | null) => (v ? new Date(`${v.slice(0, 10)}T00:00:00.000Z`) : null)

export async function portalAcknowledge(token: string, poId: string, input: { promisedDeliveryDate?: string | null; reference?: string | null }) {
  const { supplier, po } = await ownPo(token, poId)
  if (!OPEN_PO.includes(po.status)) throw new ApiUserError("This order can't be acknowledged any more", 400)
  const updated = await tenantDb(supplier.orgId).purchaseOrder.update({
    where: { id: poId },
    data: { acknowledgedAt: new Date(), acknowledgementRef: input.reference || po.acknowledgementRef, promisedDeliveryDate: day(input.promisedDeliveryDate) ?? po.promisedDeliveryDate },
  })
  await notifyTeam(supplier.orgId, `${supplier.name} acknowledged ${po.poNumber}${updated.promisedDeliveryDate ? `, promising delivery by ${updated.promisedDeliveryDate.toISOString().slice(0, 10)}` : ""}.`, "supplier_portal")
  return { ok: true }
}

export async function portalShippingNotice(
  token: string,
  poId: string,
  input: { reference?: string | null; shipDate?: string | null; expectedDate?: string | null; carrierName?: string | null; trackingNumber?: string | null; notes?: string | null; lines: { poLineId: string; qty: number }[] }
) {
  const { supplier, po } = await ownPo(token, poId)
  if (!OPEN_PO.includes(po.status)) throw new ApiUserError("This order isn't open for deliveries", 400)
  const byId = new Map(po.lines.map((l) => [l.id, l]))
  const lines = input.lines.filter((l) => l.qty > 0)
  if (lines.length === 0) throw new ApiUserError("Enter the quantity shipped on at least one line", 400)
  for (const l of lines) {
    const pl = byId.get(l.poLineId)
    if (!pl) throw new ApiUserError("A line doesn't belong to this order", 400)
    if (l.qty > Number(pl.qty) - Number(pl.receivedQty) + 1e-9) throw new ApiUserError(`${pl.description}: more than is still due`, 400)
  }
  const asn = await tenantDb(supplier.orgId).advanceShippingNotice.create({
    data: {
      orgId: supplier.orgId,
      poId,
      supplierId: supplier.id,
      reference: input.reference || null,
      shipDate: day(input.shipDate) ?? new Date(),
      expectedDate: day(input.expectedDate),
      carrierName: input.carrierName || null,
      trackingNumber: input.trackingNumber || null,
      notes: input.notes || null,
      lines: lines.map((l) => ({ poLineId: l.poLineId, description: byId.get(l.poLineId)!.description, qty: l.qty })),
    },
  })
  await notifyTeam(supplier.orgId, `${supplier.name} shipped goods on ${po.poNumber}${asn.expectedDate ? `, arriving ${asn.expectedDate.toISOString().slice(0, 10)}` : ""}.`, "supplier_portal")
  return asn
}

export async function portalSubmitInvoice(
  token: string,
  input: { poId?: string | null; invoiceNumber: string; invoiceDate?: string | null; dueDate?: string | null; amount: number; taxAmount?: number | null; currency: string; notes?: string | null; fileUrl?: string | null; fileName?: string | null }
) {
  const supplier = await supplierByToken(token)
  if (!supplier) throw new ApiUserError("Link not valid", 404)
  const db = tenantDb(supplier.orgId)
  let poId: string | null = null
  if (input.poId) {
    const po = await db.purchaseOrder.findUnique({ where: { id: input.poId }, select: { supplierId: true } })
    if (!po || po.supplierId !== supplier.id) throw new ApiUserError("Purchase order not found", 404)
    poId = input.poId
  }
  const number = input.invoiceNumber.trim()
  if (await db.supplierInvoice.findFirst({ where: { invoiceNumber: number }, select: { id: true } })) {
    throw new ApiUserError(`Invoice ${number} has already been submitted`, 409)
  }
  const invoice = await db.supplierInvoice.create({
    data: {
      orgId: supplier.orgId,
      supplierId: supplier.id,
      poId,
      invoiceNumber: number,
      amount: input.amount,
      taxAmount: input.taxAmount ?? null,
      currency: input.currency,
      invoiceDate: day(input.invoiceDate) ?? new Date(),
      receivedDate: new Date(),
      dueDate: day(input.dueDate),
      notes: input.notes || null,
      fileUrl: input.fileUrl || null,
      fileName: input.fileName || null,
      submittedViaPortal: true,
    },
  })
  await notifyTeam(supplier.orgId, `${supplier.name} submitted invoice ${number} (${input.currency} ${input.amount.toLocaleString("en-US")}) through the supplier portal. Review it in Finance.`, "supplier_portal")
  return { id: invoice.id, invoiceNumber: invoice.invoiceNumber }
}
