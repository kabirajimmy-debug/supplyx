import { prisma } from "@/lib/prisma"
import { tenantDb } from "@/lib/tenant-db"
import { notifyOrgUsers } from "@/lib/notifications"
import { logAudit } from "@/lib/audit"
import type { MarketplaceListingInput } from "@/lib/validations/trading-community"

export class TradingCommunityError extends Error {
  status: number
  constructor(message: string, status: number = 400) {
    super(message)
    this.status = status
  }
}

/**
 * Publishes (or updates) one of the org's own products as a Trading
 * Community marketplace listing. Shared by the manual
 * app/api/v1/trading-community/listings POST route and SupplyX AI's
 * proposePublishListing confirm-action — the same validated write path
 * either way, never trusting an AI-proposed payload as-is.
 */
export async function publishMarketplaceListing(orgId: string, userId: string, data: MarketplaceListingInput) {
  const db = tenantDb(orgId)

  const product = await db.product.findUnique({ where: { id: data.productId } })
  if (!product) throw new TradingCommunityError("Product not found", 404)

  const listing = await db.marketplaceListing.upsert({
    where: { orgId_productId: { orgId, productId: data.productId } },
    create: {
      orgId,
      productId: data.productId,
      visibility: data.visibility,
      priceMin: data.priceMin ?? null,
      priceMax: data.priceMax ?? null,
      currency: data.currency || null,
      availableQty: data.availableQty ?? null,
      imageUrls: data.imageUrls,
      publishedAt: data.visibility === "PRIVATE" ? null : new Date(),
    },
    update: {
      visibility: data.visibility,
      priceMin: data.priceMin ?? null,
      priceMax: data.priceMax ?? null,
      currency: data.currency || null,
      availableQty: data.availableQty ?? null,
      imageUrls: data.imageUrls,
      publishedAt: data.visibility === "PRIVATE" ? null : new Date(),
    },
    include: { product: { select: { id: true, name: true, sku: true, uom: true } } },
  })

  await logAudit({ orgId, userId, action: "upsert", entityType: "MarketplaceListing", entityId: listing.id, after: listing })

  return listing
}

/**
 * Finds the buyer's private Supplier record for a given responding
 * organization, creating one the first time these two orgs trade. This is
 * the bridge in practice: every downstream flow (Quotation.supplierId,
 * PurchaseOrder.supplierId, shipments, customs) keeps working exactly as it
 * does today because it's still just a normal Supplier row — linkedOrgId is
 * the only thing marking it as "this supplier is also a real platform org."
 * Populated only from the responding org's own real name/country — nothing
 * fabricated.
 */
export async function findOrCreateLinkedSupplier(buyerOrgId: string, respondingOrgId: string) {
  const db = tenantDb(buyerOrgId)

  const existing = await db.supplier.findFirst({ where: { linkedOrgId: respondingOrgId } })
  if (existing) return existing

  const respondingOrg = await prisma.organization.findUnique({ where: { id: respondingOrgId } })
  if (!respondingOrg) throw new TradingCommunityError("Responding organization not found", 404)

  // Supplier.name is unique per (orgId, name) — fall back to a numbered
  // suffix in the unlikely event the buyer already has an unrelated private
  // supplier with the exact same name.
  let name = respondingOrg.name
  let suffix = 2
  while (await db.supplier.findFirst({ where: { name } })) {
    name = `${respondingOrg.name} (${suffix})`
    suffix++
  }

  return db.supplier.create({
    data: {
      orgId: buyerOrgId,
      name,
      country: respondingOrg.country ?? "Unknown",
      status: "ACTIVE",
      linkedOrgId: respondingOrgId,
    },
  })
}

export interface CommunityQuotationLineInput {
  rfqLineId: string
  unitPrice: number
  leadTimeDays?: number
  moq?: number
}

/**
 * Cross-tenant quote submission: creates a real Quotation in the *buyer's*
 * tenant scope (via tenantDb(buyerOrgId)) with respondingOrgId set, so the
 * responding org can find and manage it later without ever needing the
 * buyer's internal Supplier id. The RFQ must actually be open to the
 * community — this is re-checked server-side, never trusted from the client.
 */
export async function submitCommunityQuotation(params: {
  rfqId: string
  respondingOrgId: string
  currency: string
  validUntil?: Date | null
  lines: CommunityQuotationLineInput[]
}) {
  const { rfqId, respondingOrgId, currency, validUntil, lines } = params

  const rfq = await prisma.rFQ.findFirst({
    where: { id: rfqId, visibility: { not: "PRIVATE" }, status: "OPEN" },
    include: { lines: true },
  })
  if (!rfq) throw new TradingCommunityError("This RFQ is not open to community quotations", 404)

  const validLineIds = new Set(rfq.lines.map((l) => l.id))
  if (lines.length === 0 || lines.some((l) => !validLineIds.has(l.rfqLineId))) {
    throw new TradingCommunityError("Quote every line on this RFQ using its own line ids", 400)
  }

  const supplier = await findOrCreateLinkedSupplier(rfq.orgId, respondingOrgId)
  const db = tenantDb(rfq.orgId)

  const quotation = await db.quotation.upsert({
    where: { rfqId_supplierId: { rfqId, supplierId: supplier.id } },
    create: {
      orgId: rfq.orgId,
      rfqId,
      supplierId: supplier.id,
      respondingOrgId,
      currency,
      validUntil: validUntil ?? null,
      lines: { create: lines.map((l) => ({ rfqLineId: l.rfqLineId, unitPrice: l.unitPrice, leadTimeDays: l.leadTimeDays, moq: l.moq })) },
    },
    update: {
      currency,
      validUntil: validUntil ?? null,
      lines: { deleteMany: {}, create: lines.map((l) => ({ rfqLineId: l.rfqLineId, unitPrice: l.unitPrice, leadTimeDays: l.leadTimeDays, moq: l.moq })) },
    },
    include: { lines: true, rfq: { select: { title: true } } },
  })

  const respondingOrg = await prisma.organization.findUnique({ where: { id: respondingOrgId }, select: { name: true } })
  await notifyOrgUsers(
    rfq.orgId,
    "community_quotation_received",
    `${respondingOrg?.name ?? "A company"} submitted a quotation for your RFQ "${rfq.title}".`
  )

  return quotation
}

/**
 * A responding org's own submitted community quotations, across every
 * buyer org they've quoted — something tenantDb(orgId) can't express since
 * these Quotation rows are owned by the *buyer's* tenant, not the
 * responder's. Read-only, filtered strictly to respondingOrgId = the
 * caller's own org, so this never surfaces another org's outgoing quotes.
 */
export function listRespondedQuotations(respondingOrgId: string) {
  return prisma.quotation.findMany({
    where: { respondingOrgId },
    include: {
      rfq: { select: { id: true, title: true, dueDate: true, status: true } },
      org: { select: { id: true, name: true, country: true } },
      lines: true,
      purchaseOrders: { select: { id: true, poNumber: true, status: true } },
    },
    orderBy: { createdAt: "desc" },
  })
}

/**
 * Called right after the existing PO-generation code path
 * (app/api/v1/purchase-orders/route.ts) creates a PurchaseOrder from a
 * Quotation. A no-op unless that quotation has respondingOrgId set (i.e. it
 * came from a community RFQ) — the private, non-community PO flow is
 * completely unaffected. Creates the Trade the moment the deal has a real
 * PO, linking every artifact that exists so far.
 */
export async function syncTradeForPurchaseOrder(purchaseOrderId: string) {
  const po = await prisma.purchaseOrder.findUnique({
    where: { id: purchaseOrderId },
    include: { quotation: true },
  })
  const respondingOrgId = po?.quotation?.respondingOrgId
  if (!po || !po.quotation || !respondingOrgId) return null

  const quotation = po.quotation
  const existing = await prisma.trade.findFirst({ where: { quotationId: quotation.id } })
  if (existing) {
    return prisma.trade.update({
      where: { id: existing.id },
      data: { purchaseOrderId: po.id, status: "PO_CREATED" },
    })
  }

  const trade = await prisma.trade.create({
    data: {
      buyerOrgId: po.orgId,
      sellerOrgId: respondingOrgId,
      rfqId: quotation.rfqId,
      quotationId: quotation.id,
      purchaseOrderId: po.id,
      status: "PO_CREATED",
      currency: po.currency,
    },
  })

  await prisma.tradeEvent.create({
    data: {
      tradeId: trade.id,
      actorOrgId: po.orgId,
      type: "trade_started",
      payload: { poNumber: po.poNumber },
    },
  })

  const buyerOrg = await prisma.organization.findUnique({ where: { id: po.orgId }, select: { name: true } })
  await notifyOrgUsers(respondingOrgId, "trade_started", `${buyerOrg?.name ?? "A buyer"} created Purchase Order ${po.poNumber} — a Trade Room is now open.`)

  return trade
}

/** Called after app/api/v1/rfqs/[id]/award/route.ts awards a quotation — a no-op unless that quotation came from the community (respondingOrgId set). */
export async function notifyQuotationAwarded(quotationId: string) {
  const quotation = await prisma.quotation.findUnique({
    where: { id: quotationId },
    include: { rfq: { select: { title: true } }, org: { select: { name: true } } },
  })
  if (!quotation?.respondingOrgId) return

  await notifyOrgUsers(
    quotation.respondingOrgId,
    "community_quotation_awarded",
    `${quotation.org.name} awarded your quotation for "${quotation.rfq.title}".`
  )
}
