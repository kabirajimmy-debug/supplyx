import { prisma } from "@/lib/prisma"
import { tenantDb } from "@/lib/tenant-db"
import { notifyOrgUsers } from "@/lib/notifications"
import { optionalDate } from "@/lib/commerce"
import type { ContractInput } from "@/lib/validations/procurement"

/** Default warning window when a contract has no notice period. */
export const DEFAULT_EXPIRY_WARNING_DAYS = 30

export async function nextContractNumber(orgId: string) {
  const year = new Date().getUTCFullYear()
  const prefix = `CTR-${year}-`
  const count = await tenantDb(orgId).contract.count({ where: { contractNumber: { startsWith: prefix } } })
  return `${prefix}${String(count + 1).padStart(4, "0")}`
}

/** Returns an error message when another contract already uses this number. */
export async function contractNumberTaken(orgId: string, contractNumber: string, exceptId?: string) {
  const existing = await tenantDb(orgId).contract.findFirst({
    where: { contractNumber, ...(exceptId ? { id: { not: exceptId } } : {}) },
    select: { id: true },
  })
  return existing ? `Contract number ${contractNumber} is already used` : null
}

export function contractData(data: ContractInput) {
  return {
    supplierId: data.supplierId,
    title: data.title,
    type: data.type,
    startDate: new Date(data.startDate),
    endDate: new Date(data.endDate),
    value: data.value ?? null,
    currency: data.currency || null,
    terms: data.terms || null,
    ownerName: data.ownerName || null,
    paymentTerms: data.paymentTerms || null,
    incoterm: data.incoterm || null,
    incotermLocation: data.incotermLocation || null,
    governingLaw: data.governingLaw || null,
    jurisdiction: data.jurisdiction || null,
    disputeResolution: data.disputeResolution || null,
    autoRenew: data.autoRenew ?? false,
    renewalTermMonths: data.renewalTermMonths ?? null,
    noticePeriodDays: data.noticePeriodDays ?? null,
    priceAdjustment: data.priceAdjustment || null,
    liabilityCap: data.liabilityCap ?? null,
    penaltyClause: data.penaltyClause || null,
    serviceLevels: data.serviceLevels || null,
    buyerSignatoryName: data.buyerSignatoryName || null,
    buyerSignatoryTitle: data.buyerSignatoryTitle || null,
    supplierSignatoryName: data.supplierSignatoryName || null,
    supplierSignatoryTitle: data.supplierSignatoryTitle || null,
    signedAt: optionalDate(data.signedAt),
    documentUrl: data.documentUrl || null,
    documentName: data.documentName || null,
  }
}

export function contractItemsData(items: ContractInput["items"]) {
  return (items ?? []).map((i) => ({
    productId: i.productId || null,
    description: i.description,
    unitPrice: i.unitPrice,
    uom: i.uom || null,
    minQty: i.minQty ?? null,
    maxQty: i.maxQty ?? null,
    leadTimeDays: i.leadTimeDays ?? null,
  }))
}

function addMonths(date: Date, months: number) {
  const d = new Date(date)
  d.setUTCMonth(d.getUTCMonth() + months)
  return d
}

/** Extend a contract by its renewal term (default 12 months) and bump its version. */
export async function renewContract(orgId: string, contractId: string) {
  const db = tenantDb(orgId)
  const contract = await db.contract.findUnique({ where: { id: contractId } })
  if (!contract) return null
  const months = contract.renewalTermMonths ?? 12
  const base = contract.endDate > new Date() ? contract.endDate : new Date()
  return db.contract.update({
    where: { id: contractId },
    data: { endDate: addMonths(base, months), status: "ACTIVE", version: { increment: 1 }, renewalAlertSentAt: null },
  })
}

/**
 * Daily job across all organizations:
 *  - warn once when an active contract enters its notice period (or the last 30 days);
 *  - renew auto-renewing contracts that reached their end date;
 *  - mark the others EXPIRED.
 */
export async function processContractLifecycle() {
  const now = new Date()
  const active = await prisma.contract.findMany({
    where: { status: "ACTIVE", org: { status: "ACTIVE" } },
    select: {
      id: true,
      orgId: true,
      title: true,
      contractNumber: true,
      endDate: true,
      autoRenew: true,
      noticePeriodDays: true,
      renewalAlertSentAt: true,
      supplier: { select: { name: true } },
    },
  })

  const result = { warned: 0, renewed: 0, expired: 0 }
  for (const c of active) {
    const label = `${c.contractNumber ?? c.title} with ${c.supplier.name}`
    if (c.endDate < now) {
      if (c.autoRenew) {
        await renewContract(c.orgId, c.id)
        await notifyOrgUsers(c.orgId, "contract_renewed", `Contract ${label} renewed automatically.`)
        result.renewed++
      } else {
        await tenantDb(c.orgId).contract.update({ where: { id: c.id }, data: { status: "EXPIRED" } })
        await notifyOrgUsers(c.orgId, "contract_expired", `Contract ${label} has expired.`)
        result.expired++
      }
      continue
    }
    const warnDays = Math.max(c.noticePeriodDays ?? 0, DEFAULT_EXPIRY_WARNING_DAYS)
    const daysLeft = Math.ceil((c.endDate.getTime() - now.getTime()) / 86_400_000)
    if (daysLeft <= warnDays && !c.renewalAlertSentAt) {
      const action = c.autoRenew
        ? `It renews automatically unless notice is given${c.noticePeriodDays ? ` ${c.noticePeriodDays} days before the end` : ""}.`
        : "Renew or renegotiate it before then."
      await notifyOrgUsers(c.orgId, "contract_expiring", `Contract ${label} ends in ${daysLeft} days. ${action}`)
      await tenantDb(c.orgId).contract.update({ where: { id: c.id }, data: { renewalAlertSentAt: now } })
      result.warned++
    }
  }
  return result
}
