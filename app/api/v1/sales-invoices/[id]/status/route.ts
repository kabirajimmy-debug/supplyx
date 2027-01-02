import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { refreshSalesInvoiceStatus } from "@/lib/sales"
import { assignInternalFiscal, usesEfrisLayoutFor } from "@/lib/fiscal"
import { efrisEnabled, submitInvoiceToEfris } from "@/lib/efris/submit"

type Params = { params: Promise<{ id: string }> }

const schema = z.object({ action: z.enum(["issue", "void"]) })

/** Issue a draft (locks it), or void a document issued in error (the number is kept). */
export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user, org } = await requireApiSession()
  const { id } = await params
  const { action } = schema.parse(await request.json())
  const db = tenantDb(orgId)
  const before = await db.salesInvoice.findUnique({ where: { id }, include: { payments: { select: { id: true } } } })
  if (!before) return NextResponse.json({ error: "Invoice not found" }, { status: 404 })

  let invoice
  if (action === "issue") {
    if (before.status !== "DRAFT") return NextResponse.json({ error: "Only a draft can be issued" }, { status: 400 })
    invoice = await db.salesInvoice.update({ where: { id }, data: { status: "ISSUED", issueDate: new Date() } })
    // With EFRIS connected, fiscalise with URA. Otherwise (or if URA can't be
    // reached) give it internal SX-prefixed references so the URA layout is
    // complete; those are clearly not URA numbers and can be sent later.
    let efrisError: string | null = null
    let fiscalised = false
    if (before.type === "INVOICE" && (await efrisEnabled(orgId))) {
      try {
        invoice = await submitInvoiceToEfris(orgId, id)
        fiscalised = true
      } catch (e) {
        efrisError = e instanceof Error ? e.message : "EFRIS submission failed"
      }
    }
    if (!fiscalised && usesEfrisLayoutFor(org)) invoice = (await assignInternalFiscal(orgId, id)) ?? invoice
    if (efrisError) invoice = { ...invoice, efrisError } as typeof invoice
    if (before.salesOrderId && before.type === "INVOICE") {
      // "Invoiced" only once the goods have gone out (or the order has nothing to deliver), so open deliveries stay visible.
      const so = await db.salesOrder.findUnique({ where: { id: before.salesOrderId }, include: { lines: { select: { productId: true } } } })
      if (so && (so.status === "SHIPPED" || (so.status === "CONFIRMED" && !so.lines.some((l) => l.productId)))) {
        await db.salesOrder.update({ where: { id: so.id }, data: { status: "INVOICED" } })
      }
    }
  } else {
    if (before.payments.length > 0) return NextResponse.json({ error: "Remove its payments before voiding" }, { status: 400 })
    if (before.status === "VOID") return NextResponse.json({ error: "Already void" }, { status: 400 })
    invoice = await db.salesInvoice.update({ where: { id }, data: { status: "VOID" } })
  }
  if (before.creditedInvoiceId) await refreshSalesInvoiceStatus(orgId, before.creditedInvoiceId)

  await logAudit({ orgId, userId: user.id, action, entityType: "SalesInvoice", entityId: id, before, after: invoice })
  return NextResponse.json(invoice)
})
