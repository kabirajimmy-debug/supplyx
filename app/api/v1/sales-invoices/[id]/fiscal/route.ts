import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { fiscalDetailsSchema } from "@/lib/validations/sales"

type Params = { params: Promise<{ id: string }> }

/**
 * Record the fiscal details the tax authority issued for this invoice
 * (URA EFRIS: Fiscal Document Number, verification code, device number, QR).
 * They are copied from the EFRIS portal or fiscal device; this app does not fiscalise.
 */
export const PUT = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const data = fiscalDetailsSchema.parse(await request.json())
  const db = tenantDb(orgId)
  const before = await db.salesInvoice.findUnique({ where: { id } })
  if (!before) return NextResponse.json({ error: "Invoice not found" }, { status: 404 })
  if (before.type === "PROFORMA") return NextResponse.json({ error: "Proforma invoices are not fiscalised" }, { status: 400 })
  if (before.status === "VOID") return NextResponse.json({ error: "This invoice is void" }, { status: 400 })

  const duplicate = await db.salesInvoice.findFirst({
    where: { fiscalDocumentNumber: data.fiscalDocumentNumber, id: { not: id } },
    select: { invoiceNumber: true },
  })
  if (duplicate) {
    return NextResponse.json({ error: `This Fiscal Document Number is already recorded on ${duplicate.invoiceNumber}` }, { status: 409 })
  }

  const issuedAt = data.fiscalIssuedAt ? new Date(data.fiscalIssuedAt) : null
  if (issuedAt && Number.isNaN(issuedAt.getTime())) return NextResponse.json({ error: "Invalid fiscal issue date" }, { status: 400 })

  const invoice = await db.salesInvoice.update({
    where: { id },
    data: {
      fiscalDocumentNumber: data.fiscalDocumentNumber,
      fiscalVerificationCode: data.fiscalVerificationCode || null,
      fiscalDeviceNumber: data.fiscalDeviceNumber || null,
      fiscalIssuedAt: issuedAt,
      fiscalQrCode: data.fiscalQrCode || null,
      fiscalMode: data.fiscalMode ?? "Online",
    },
  })
  await logAudit({ orgId, userId: user.id, action: "update", entityType: "SalesInvoice", entityId: id, before, after: invoice })
  return NextResponse.json(invoice)
})
