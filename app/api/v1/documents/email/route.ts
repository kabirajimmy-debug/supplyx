import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { invalidateTag } from "@/lib/cache"
import { sendDocumentEmail } from "@/lib/email"

const ENTITY_TYPES = ["PurchaseOrder", "SalesInvoice", "SalesOrder", "DeliveryNote", "Contract"] as const
const MAX_PDF_BYTES = 8 * 1024 * 1024

const sendSchema = z.object({
  entityType: z.enum(ENTITY_TYPES),
  entityId: z.string().min(1),
  to: z.array(z.string().trim().email("Check the recipient email addresses")).min(1, "Add at least one recipient").max(20),
  cc: z.array(z.string().trim().email("Check the CC email addresses")).max(20).optional(),
  subject: z.string().trim().min(1).max(300),
  message: z.string().max(10_000),
  fileName: z.string().trim().min(1).max(200),
  pdfBase64: z.string().min(1),
})

/** The document's number, confirming it belongs to this organization. */
async function documentNumber(orgId: string, entityType: (typeof ENTITY_TYPES)[number], id: string) {
  const db = tenantDb(orgId)
  switch (entityType) {
    case "PurchaseOrder":
      return (await db.purchaseOrder.findUnique({ where: { id }, select: { poNumber: true } }))?.poNumber
    case "SalesInvoice":
      return (await db.salesInvoice.findUnique({ where: { id }, select: { invoiceNumber: true } }))?.invoiceNumber
    case "SalesOrder":
      return (await db.salesOrder.findUnique({ where: { id }, select: { orderNumber: true } }))?.orderNumber
    case "DeliveryNote":
      return (await db.deliveryNote.findUnique({ where: { id }, select: { deliveryNumber: true } }))?.deliveryNumber
    case "Contract": {
      const c = await db.contract.findUnique({ where: { id }, select: { contractNumber: true, title: true } })
      return c ? (c.contractNumber ?? c.title) : undefined
    }
  }
}

export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()
  const entityType = request.nextUrl.searchParams.get("entityType") ?? ""
  const entityId = request.nextUrl.searchParams.get("entityId") ?? ""
  const emails = await tenantDb(orgId).documentEmail.findMany({ where: { entityType, entityId }, orderBy: { createdAt: "desc" }, take: 50 })
  return NextResponse.json({ emails })
})

/** Email a document's PDF (built in the browser) and keep a sent log. Emailing an approved PO marks it as sent. */
export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user, org } = await requireApiSession()
  const data = sendSchema.parse(await request.json())
  const number = await documentNumber(orgId, data.entityType, data.entityId)
  if (number === undefined) return NextResponse.json({ error: "Document not found" }, { status: 404 })

  const pdfBuffer = Buffer.from(data.pdfBase64.replace(/^data:application\/pdf;base64,/, ""), "base64")
  if (pdfBuffer.length === 0 || pdfBuffer.length > MAX_PDF_BYTES) return NextResponse.json({ error: "The PDF is empty or too large" }, { status: 400 })
  if (pdfBuffer.subarray(0, 4).toString() !== "%PDF") return NextResponse.json({ error: "The attachment isn't a PDF" }, { status: 400 })

  const result = await sendDocumentEmail({
    to: data.to,
    cc: data.cc,
    replyTo: user.email,
    subject: data.subject,
    heading: data.subject,
    message: data.message,
    orgName: org.legalName || org.name,
    senderName: user.name,
    pdfBuffer,
    fileName: data.fileName,
  })

  const log = await tenantDb(orgId).documentEmail.create({
    data: {
      orgId,
      entityType: data.entityType,
      entityId: data.entityId,
      documentNumber: number,
      to: data.to,
      cc: data.cc ?? [],
      subject: data.subject,
      fileName: data.fileName,
      status: result.status,
      error: result.error ?? null,
      providerId: result.id ?? null,
      sentById: user.id,
      sentByName: user.name,
    },
  })
  await logAudit({ orgId, userId: user.id, action: "email", entityType: data.entityType, entityId: data.entityId, after: { to: data.to, status: result.status } })

  if (result.status !== "SENT") {
    return NextResponse.json({ error: result.error ?? "The email couldn't be sent", log }, { status: result.status === "NOT_CONFIGURED" ? 503 : 502 })
  }

  if (data.entityType === "PurchaseOrder") {
    await tenantDb(orgId).purchaseOrder.updateMany({ where: { id: data.entityId, status: "APPROVED" }, data: { status: "SENT", sentAt: new Date() } })
    await invalidateTag(orgId, "purchase-orders")
  }
  return NextResponse.json({ log }, { status: 201 })
})
