import { createHash } from "node:crypto"
import { tenantDb } from "@/lib/tenant-db"

/**
 * Internal fiscal references for the URA EFRIS invoice layout, used until the
 * organization is connected to EFRIS. They follow EFRIS's shape (document
 * number, device number, verification code) so the invoice and QR are complete,
 * but carry an "SX" prefix so nobody can mistake them for numbers URA issued.
 * When EFRIS is connected, URA's numbers replace them (fiscalSource = "EFRIS").
 */

export const INTERNAL_FISCAL_PREFIX = "SX"

export function usesEfrisLayoutFor(org: { invoiceFormat?: string | null; country?: string | null }) {
  if (org.invoiceFormat === "URA_EFRIS") return true
  if (org.invoiceFormat === "STANDARD") return false
  const c = (org.country ?? "").trim().toLowerCase()
  return c === "uganda" || c === "ug" || c === "uga"
}

/** Device number: one per organization, e.g. SX-E-7F3A9C21. */
export function internalDeviceNumber(orgId: string) {
  return `${INTERNAL_FISCAL_PREFIX}-E-${createHash("sha256").update(`device:${orgId}`).digest("hex").slice(0, 8).toUpperCase()}`
}

/** Verification code: 20 digits derived from the document's identity and total, so it changes if they do. */
export function internalVerificationCode(input: { orgId: string; invoiceId: string; invoiceNumber: string; total: string | number }) {
  const hex = createHash("sha256").update(`verify:${input.orgId}:${input.invoiceId}:${input.invoiceNumber}:${Number(input.total).toFixed(2)}`).digest("hex")
  const digits = BigInt(`0x${hex.slice(0, 24)}`).toString().padStart(20, "0").slice(-20)
  return `${INTERNAL_FISCAL_PREFIX}${digits}`
}

/** Next document number for the year, e.g. SX2027000001 (one sequence per organization). */
async function nextInternalFdn(orgId: string, year: number) {
  const prefix = `${INTERNAL_FISCAL_PREFIX}${year}`
  const last = await tenantDb(orgId).salesInvoice.findFirst({
    where: { fiscalSource: "INTERNAL", fiscalDocumentNumber: { startsWith: prefix } },
    orderBy: { fiscalDocumentNumber: "desc" },
    select: { fiscalDocumentNumber: true },
  })
  const seq = last?.fiscalDocumentNumber ? Number(last.fiscalDocumentNumber.slice(prefix.length)) + 1 : 1
  return `${prefix}${String(seq).padStart(6, "0")}`
}

/**
 * Assign internal fiscal references to an issued invoice or credit note that
 * has none yet. Returns the updated invoice, or null when nothing was needed.
 */
export async function assignInternalFiscal(orgId: string, invoiceId: string) {
  const db = tenantDb(orgId)
  const inv = await db.salesInvoice.findUnique({
    where: { id: invoiceId },
    select: { id: true, type: true, status: true, invoiceNumber: true, total: true, issueDate: true, fiscalDocumentNumber: true },
  })
  if (!inv || inv.type === "PROFORMA" || inv.status === "DRAFT" || inv.status === "VOID" || inv.fiscalDocumentNumber) return null

  const issuedAt = new Date()
  for (let attempt = 0; attempt < 5; attempt++) {
    const fdn = await nextInternalFdn(orgId, issuedAt.getFullYear())
    const clash = await db.salesInvoice.findFirst({ where: { fiscalDocumentNumber: fdn }, select: { id: true } })
    if (clash) continue
    return db.salesInvoice.update({
      where: { id: invoiceId },
      data: {
        fiscalSource: "INTERNAL",
        fiscalDocumentNumber: fdn,
        fiscalDeviceNumber: internalDeviceNumber(orgId),
        fiscalVerificationCode: internalVerificationCode({ orgId, invoiceId, invoiceNumber: inv.invoiceNumber, total: inv.total.toString() }),
        fiscalIssuedAt: issuedAt,
        fiscalQrCode: null,
        fiscalMode: null,
      },
    })
  }
  throw new Error("Couldn't allocate an internal fiscal number; please try again")
}
