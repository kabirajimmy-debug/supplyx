import { prisma } from "@/lib/prisma"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { buildRfqPdfBuffer } from "@/lib/rfq-documents"
import { sendRfqInviteEmail } from "@/lib/email"
import type { PublicQuotationInput, RfqInput } from "@/lib/validations/procurement"

export class RfqError extends Error {
  status: number
  constructor(message: string, status: 404 | 400 = 400) {
    super(message)
    this.status = status
  }
}

/** Creates an RFQ and emails its invites — shared by POST /api/v1/rfqs and approved agent actions (lib/ai/agent-actions.ts). */
export async function createRfq(orgId: string, userId: string, data: RfqInput) {
  const db = tenantDb(orgId)

  // Invite rows reference supplierId directly, which tenantDb's scoping
  // doesn't reach inside a nested create — confirm every id is this org's own.
  const ownedCount = await db.supplier.count({ where: { id: { in: data.supplierIds } } })
  if (ownedCount !== new Set(data.supplierIds).size) throw new RfqError("One or more suppliers not found", 400)

  const rfq = await db.rFQ.create({
    data: {
      orgId,
      title: data.title,
      requisitionId: data.requisitionId || null,
      dueDate: data.dueDate ? new Date(data.dueDate) : null,
      deliveryLocation: data.deliveryLocation || null,
      requiredDeliveryDate: data.requiredDeliveryDate ? new Date(data.requiredDeliveryDate) : null,
      paymentTermsRequested: data.paymentTermsRequested || null,
      incoterm: data.incoterm || null,
      quotationValidityDays: data.quotationValidityDays,
      visibility: data.visibility ?? "PRIVATE",
      lines: {
        create: data.lines.map((line) => ({
          productId: line.productId || null,
          description: line.description,
          specification: line.specification || null,
          qty: line.qty,
          uom: line.uom,
        })),
      },
      invites: {
        create: data.supplierIds.map((supplierId) => ({ supplierId })),
      },
    },
    include: { lines: true, invites: true },
  })

  await logAudit({ orgId, userId, action: "create", entityType: "RFQ", entityId: rfq.id, after: rfq })

  // Best-effort: a failed send never fails the request — the RFQ exists and
  // its invites' public links still work and can be resent manually.
  try {
    await sendRfqToSuppliers(orgId, userId, rfq.id)
  } catch (err) {
    console.error("Failed to send RFQ invites:", err)
  }

  return rfq
}

/**
 * Generates the RFQ PDF and emails every invited supplier that has a
 * contact email on file (primary contact preferred, else the first contact
 * with an email) — the sole channel to a supplier, who has no account.
 * Best-effort per supplier: one failed send never blocks the others, and
 * never undoes the invite row that already exists (its public link works
 * regardless of whether the email arrived).
 */
export async function sendRfqToSuppliers(orgId: string, userId: string, rfqId: string) {
  const db = tenantDb(orgId)
  const rfq = await db.rFQ.findUnique({
    where: { id: rfqId },
    include: {
      org: { select: { name: true, address: true, email: true, phone: true } },
      lines: true,
      invites: { include: { supplier: { include: { contacts: true } } } },
    },
  })
  if (!rfq) throw new RfqError("RFQ not found", 404)

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? ""
  const results: { supplierId: string; sent: boolean }[] = []

  for (const invite of rfq.invites) {
    const contact = invite.supplier.contacts.find((c) => c.isPrimary && c.email) ?? invite.supplier.contacts.find((c) => c.email)
    if (!contact?.email) {
      results.push({ supplierId: invite.supplierId, sent: false })
      continue
    }

    const publicUrl = `${baseUrl}/rfq/${invite.publicToken}`
    const pdfBuffer = await buildRfqPdfBuffer({
      title: rfq.title,
      dueDate: rfq.dueDate?.toISOString() ?? null,
      deliveryLocation: rfq.deliveryLocation,
      requiredDeliveryDate: rfq.requiredDeliveryDate?.toISOString() ?? null,
      paymentTermsRequested: rfq.paymentTermsRequested,
      incoterm: rfq.incoterm,
      quotationValidityDays: rfq.quotationValidityDays,
      orgName: rfq.org.name,
      orgAddress: rfq.org.address,
      orgEmail: rfq.org.email,
      orgPhone: rfq.org.phone,
      lines: rfq.lines.map((l) => ({ description: l.description, specification: l.specification, qty: l.qty.toString(), uom: l.uom })),
      supplierName: invite.supplier.name,
      publicUrl,
    })

    const result = await sendRfqInviteEmail(contact.email, {
      supplierName: invite.supplier.name,
      orgName: rfq.org.name,
      rfqTitle: rfq.title,
      dueDate: rfq.dueDate ? rfq.dueDate.toLocaleDateString() : null,
      url: publicUrl,
      pdfBuffer,
      pdfFileName: `RFQ-${rfq.title.replace(/[^a-zA-Z0-9]/g, "_")}.pdf`,
    })

    if (result) {
      await db.rFQSupplierInvite.update({ where: { id: invite.id }, data: { emailSentAt: new Date() } })
    }
    results.push({ supplierId: invite.supplierId, sent: result !== null })
  }

  await logAudit({ orgId, userId, action: "send_rfq_invites", entityType: "RFQ", entityId: rfqId, after: { results } })
  return results
}

/**
 * Whitelisted, public-safe view of an RFQ for a specific supplier's invite
 * link — scoped by the invite's own publicToken, not the RFQ id, so one
 * supplier's link can never be used to browse another supplier's invite.
 */
export async function getPublicRfqInvite(token: string) {
  const invite = await prisma.rFQSupplierInvite.findUnique({
    where: { publicToken: token },
    include: {
      supplier: { select: { name: true } },
      rfq: {
        include: {
          org: { select: { name: true } },
          lines: { select: { id: true, description: true, specification: true, qty: true, uom: true } },
        },
      },
    },
  })
  if (!invite) return null

  return {
    inviteId: invite.id,
    inviteStatus: invite.status,
    supplierName: invite.supplier.name,
    postedBy: invite.rfq.org.name,
    rfqId: invite.rfq.id,
    title: invite.rfq.title,
    status: invite.rfq.status,
    dueDate: invite.rfq.dueDate,
    deliveryLocation: invite.rfq.deliveryLocation,
    requiredDeliveryDate: invite.rfq.requiredDeliveryDate,
    paymentTermsRequested: invite.rfq.paymentTermsRequested,
    incoterm: invite.rfq.incoterm,
    quotationValidityDays: invite.rfq.quotationValidityDays,
    lines: invite.rfq.lines.map((l) => ({ ...l, qty: l.qty.toString() })),
  }
}

/** Submits a supplier's quotation through their own invite link — no session, so the invite token IS the authentication. */
export async function submitPublicQuotation(token: string, data: PublicQuotationInput) {
  const invite = await prisma.rFQSupplierInvite.findUnique({ where: { publicToken: token }, include: { rfq: true } })
  if (!invite) throw new RfqError("Invite not found", 404)
  if (invite.rfq.status !== "OPEN") throw new RfqError("This RFQ is no longer accepting quotations", 400)

  const rfqLineIds = new Set((await prisma.rFQLine.findMany({ where: { rfqId: invite.rfqId }, select: { id: true } })).map((l) => l.id))
  for (const line of data.lines) {
    if (!rfqLineIds.has(line.rfqLineId)) throw new RfqError("One or more quoted lines do not belong to this RFQ", 400)
  }

  const quotation = await prisma.quotation.upsert({
    where: { rfqId_supplierId: { rfqId: invite.rfqId, supplierId: invite.supplierId } },
    update: {
      currency: data.currency,
      validUntil: data.validUntil ? new Date(data.validUntil) : null,
      status: "SUBMITTED",
      lines: { deleteMany: {}, create: data.lines.map((l) => ({ rfqLineId: l.rfqLineId, unitPrice: l.unitPrice, leadTimeDays: l.leadTimeDays, moq: l.moq })) },
    },
    create: {
      orgId: invite.rfq.orgId,
      rfqId: invite.rfqId,
      supplierId: invite.supplierId,
      currency: data.currency,
      validUntil: data.validUntil ? new Date(data.validUntil) : null,
      lines: { create: data.lines.map((l) => ({ rfqLineId: l.rfqLineId, unitPrice: l.unitPrice, leadTimeDays: l.leadTimeDays, moq: l.moq })) },
    },
    include: { lines: true },
  })

  await prisma.rFQSupplierInvite.update({ where: { id: invite.id }, data: { status: "RESPONDED" } })
  await logAudit({ orgId: invite.rfq.orgId, userId: null, action: "submit_public_quotation", entityType: "RFQ", entityId: invite.rfqId, after: { quotationId: quotation.id, supplierId: invite.supplierId } })

  return quotation
}
