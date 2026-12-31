import { prisma } from "@/lib/prisma"
import { ApiAuthError } from "@/lib/api-auth"
import type { TradeStatus } from "@/generated/prisma/client"

/**
 * A Trade spans two organizations, so neither side's tenantDb() can express
 * "rows where I'm either the buyer or the seller." This is the single
 * checkpoint every Trade Room API route and page must call before returning
 * anything — the literal enforcement of "a user must only access a Trade
 * Room if their organization is an authorized participant," done once here
 * instead of re-implemented per route.
 */
export async function requireTradeParticipant(tradeId: string, orgId: string) {
  const trade = await prisma.trade.findUnique({
    where: { id: tradeId },
    include: {
      buyerOrg: { select: { id: true, name: true, country: true } },
      sellerOrg: { select: { id: true, name: true, country: true } },
      rfq: { select: { id: true, title: true } },
      quotation: { select: { id: true } },
      purchaseOrder: { select: { id: true, poNumber: true } },
      shipment: { select: { id: true, referenceNumber: true, status: true } },
    },
  })

  if (!trade) throw new ApiAuthError("Trade not found", 404)
  if (trade.buyerOrgId !== orgId && trade.sellerOrgId !== orgId) {
    throw new ApiAuthError("Not authorized for this trade", 403)
  }

  return { trade, counterpartRole: trade.buyerOrgId === orgId ? ("buyer" as const) : ("seller" as const) }
}

export function listTradesForOrg(orgId: string) {
  return prisma.trade.findMany({
    where: { OR: [{ buyerOrgId: orgId }, { sellerOrgId: orgId }] },
    include: {
      buyerOrg: { select: { id: true, name: true, country: true } },
      sellerOrg: { select: { id: true, name: true, country: true } },
    },
    orderBy: { updatedAt: "desc" },
  })
}

// Callers must have already called requireTradeParticipant(tradeId, orgId)
// before any of the functions below — none of them re-check participation
// themselves, to avoid a redundant query on every message/event/document
// fetch within a single request that already resolved it once.

export function listTradeMessages(tradeId: string) {
  return prisma.tradeMessage.findMany({
    where: { tradeId },
    include: { senderOrg: { select: { id: true, name: true } }, senderUser: { select: { id: true, name: true } } },
    orderBy: { createdAt: "asc" },
  })
}

export function postTradeMessage(params: { tradeId: string; senderOrgId: string; senderUserId: string; body: string }) {
  return prisma.tradeMessage.create({
    data: params,
    include: { senderOrg: { select: { id: true, name: true } }, senderUser: { select: { id: true, name: true } } },
  })
}

export function listTradeEvents(tradeId: string) {
  return prisma.tradeEvent.findMany({
    where: { tradeId },
    include: { actorOrg: { select: { id: true, name: true } } },
    orderBy: { createdAt: "desc" },
  })
}

/** Appends a TradeEvent and bumps the Trade's status in one call — the only way trade status should ever change once a Trade exists. */
export function logTradeEvent(params: { tradeId: string; actorOrgId: string; actorUserId?: string; type: string; payload?: object; newStatus?: TradeStatus }) {
  const { tradeId, actorOrgId, actorUserId, type, payload, newStatus } = params
  return prisma.$transaction([
    prisma.tradeEvent.create({ data: { tradeId, actorOrgId, actorUserId, type, payload } }),
    ...(newStatus ? [prisma.trade.update({ where: { id: tradeId }, data: { status: newStatus } })] : []),
  ])
}

// Documents shared inside a Trade Room are ordinary Document rows (entityType
// "Trade", entityId the trade id) uploaded by either side's tenantDb(orgId) —
// but reading them back needs BOTH participants to see both sides' uploads,
// which tenantDb() can never express (it only ever sees one org's own rows).
// This is a fourth, explicitly-documented cross-tenant read exception
// alongside the three already in lib/tenant-db.ts's sweep — safe only
// because every caller has already passed requireTradeParticipant() above.
export function listTradeDocuments(tradeId: string) {
  return prisma.document.findMany({
    where: { entityType: "Trade", entityId: tradeId },
    include: { org: { select: { id: true, name: true } }, uploadedBy: { select: { id: true, name: true } } },
    orderBy: { createdAt: "desc" },
  })
}
