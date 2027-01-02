import { tenantDb } from "@/lib/tenant-db"
import { prisma } from "@/lib/prisma"
import { ApiUserError } from "@/lib/api-auth"
import { buildT109, parseT109Response, validateForEfris } from "@/lib/efris/payload"
import { efrisCall, EfrisError } from "@/lib/efris/client"

export async function efrisSettings(orgId: string) {
  return tenantDb(orgId).fiscalIntegration.findUnique({ where: { orgId } })
}

export async function efrisEnabled(orgId: string) {
  const s = await efrisSettings(orgId)
  return !!(s?.enabled && s.endpointUrl && s.tin && s.deviceNo)
}

/** Fiscalises an issued tax invoice with URA and stores URA's numbers on it. */
export async function submitInvoiceToEfris(orgId: string, invoiceId: string) {
  const s = await efrisSettings(orgId)
  if (!s?.enabled || !s.endpointUrl) throw new ApiUserError("URA EFRIS isn't connected. Set it up in Settings › Integrations.", 400)
  const db = tenantDb(orgId)
  const inv = await db.salesInvoice.findUnique({
    where: { id: invoiceId },
    include: { customer: true, lines: { include: { product: { select: { sku: true, efrisCommodityCode: true } } } } },
  })
  if (!inv) throw new ApiUserError("Invoice not found", 404)
  if (inv.fiscalSource === "EFRIS") throw new ApiUserError("This invoice is already fiscalised with URA", 400)
  if (!["ISSUED", "PARTIALLY_PAID", "PAID"].includes(inv.status)) throw new ApiUserError("Issue the invoice before sending it to EFRIS", 400)
  const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { name: true, tradeName: true, address: true, phone: true, email: true, businessRegNumber: true } })

  const input = {
    invoiceNumber: inv.invoiceNumber,
    type: inv.type,
    issueDate: inv.issueDate,
    currency: inv.currency,
    servedBy: inv.servedBy,
    notes: inv.notes,
    subtotal: Number(inv.subtotal),
    discountAmount: Number(inv.discountAmount),
    taxAmount: Number(inv.taxAmount),
    total: Number(inv.total),
    lines: inv.lines.map((l) => ({ description: l.description, qty: Number(l.qty), unitPrice: Number(l.unitPrice), discountPercent: l.discountPercent != null ? Number(l.discountPercent) : null, taxRatePercent: l.taxRatePercent != null ? Number(l.taxRatePercent) : null, uom: l.uom, sku: l.product?.sku ?? null, efrisCommodityCode: l.product?.efrisCommodityCode ?? null })),
    customer: { name: inv.customer.name, legalName: inv.customer.legalName, taxId: inv.buyerTaxId ?? inv.customer.taxId, address: inv.customer.address, email: inv.customer.email, phone: inv.customer.phone, country: inv.customer.country },
  }
  const seller = { tin: s.tin ?? "", legalName: org?.name ?? "", tradeName: org?.tradeName ?? null, address: org?.address ?? null, phone: org?.phone ?? null, email: org?.email ?? null, deviceNo: s.deviceNo ?? "", branchId: s.branchId, brn: org?.businessRegNumber ?? null }
  const problems = validateForEfris(input, seller)
  if (problems.length) throw new ApiUserError(`Not sent to EFRIS: ${problems.join("; ")}`, 400)

  try {
    const content = await efrisCall(orgId, "T109", buildT109(input, seller), { endpointUrl: s.endpointUrl, tin: seller.tin, deviceNo: seller.deviceNo, brn: seller.brn }, invoiceId)
    const fiscal = parseT109Response(content)
    if (!fiscal.fiscalDocumentNumber) throw new ApiUserError("EFRIS accepted the request but returned no Fiscal Document Number; check the submission log", 502)
    return db.salesInvoice.update({ where: { id: invoiceId }, data: { ...fiscal, fiscalMode: "Online", fiscalSource: "EFRIS" } })
  } catch (e) {
    if (e instanceof EfrisError) throw new ApiUserError(`EFRIS: ${e.message}`, 502)
    throw e
  }
}

/** T101 (server time): proves the enabler is reachable and accepts our TIN/device. */
export async function testEfrisConnection(orgId: string) {
  const s = await efrisSettings(orgId)
  if (!s?.endpointUrl || !s.tin || !s.deviceNo) throw new ApiUserError("Fill in the endpoint, TIN and device number first", 400)
  let result: string
  try {
    const content = (await efrisCall(orgId, "T101", null, { endpointUrl: s.endpointUrl, tin: s.tin, deviceNo: s.deviceNo })) as { currentTime?: string } | null
    result = `Connected. EFRIS time ${content?.currentTime ?? "(not returned)"}`
  } catch (e) {
    result = e instanceof Error ? e.message : "Failed"
  }
  await tenantDb(orgId).fiscalIntegration.update({ where: { orgId }, data: { lastCheckedAt: new Date(), lastCheckResult: result } })
  return { ok: result.startsWith("Connected"), result }
}
