import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { logAudit } from "@/lib/audit"
import { submitInvoiceToEfris } from "@/lib/efris/submit"

type Params = { params: Promise<{ id: string }> }

/** Send an issued invoice to URA EFRIS (replaces internal SX references with URA's). */
export const POST = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const invoice = await submitInvoiceToEfris(orgId, id)
  await logAudit({ orgId, userId: user.id, action: "efris_submit", entityType: "SalesInvoice", entityId: id, after: { fiscalDocumentNumber: invoice.fiscalDocumentNumber } })
  return NextResponse.json(invoice)
})
