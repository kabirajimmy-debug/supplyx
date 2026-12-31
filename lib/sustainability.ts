import { prisma } from "@/lib/prisma"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { sendSustainabilityRequestEmail } from "@/lib/email"
import type { OrganizationSustainabilityProfileInput, SustainabilityDataInput } from "@/lib/validations/sustainability"

export class SustainabilityError extends Error {
  status: number
  constructor(message: string, status: number = 400) {
    super(message)
    this.status = status
  }
}

function toDate(value: string | undefined | null): Date | null {
  return value ? new Date(value) : null
}

function sharedDataFields(data: SustainabilityDataInput) {
  return {
    renewableEnergyPercent: data.renewableEnergyPercent ?? null,
    energyConsumptionKwh: data.energyConsumptionKwh ?? null,
    waterConsumptionM3: data.waterConsumptionM3 ?? null,
    wasteGeneratedTonnes: data.wasteGeneratedTonnes ?? null,
    wasteRecycledPercent: data.wasteRecycledPercent ?? null,
    hazardousWasteTonnes: data.hazardousWasteTonnes ?? null,
    environmentalCertifications: data.environmentalCertifications,
    environmentalNotes: data.environmentalNotes || null,
    hasHumanRightsPolicy: data.hasHumanRightsPolicy,
    hasHealthSafetyPolicy: data.hasHealthSafetyPolicy,
    workplaceInjuryRatePer100: data.workplaceInjuryRatePer100 ?? null,
    childLaborPolicyInPlace: data.childLaborPolicyInPlace,
    socialCertifications: data.socialCertifications,
    socialNotes: data.socialNotes || null,
    hasAntiCorruptionPolicy: data.hasAntiCorruptionPolicy,
    hasCodeOfConduct: data.hasCodeOfConduct,
    lastAuditDate: toDate(data.lastAuditDate),
    auditFindingsSummary: data.auditFindingsSummary || null,
    governanceCertifications: data.governanceCertifications,
    governanceNotes: data.governanceNotes || null,
    reportingPeriodStart: toDate(data.reportingPeriodStart),
    reportingPeriodEnd: toDate(data.reportingPeriodEnd),
    verificationStatus: data.verificationStatus,
    evidenceUrls: data.evidenceUrls,
  }
}

// --- Path 1: a real organization's own self-maintained profile ---

export function getOrganizationSustainabilityProfile(orgId: string) {
  return tenantDb(orgId).organizationSustainabilityProfile.findUnique({ where: { orgId } })
}

export async function upsertOrganizationSustainabilityProfile(orgId: string, userId: string, data: OrganizationSustainabilityProfileInput) {
  const db = tenantDb(orgId)
  const before = await db.organizationSustainabilityProfile.findUnique({ where: { orgId } })

  const profile = await db.organizationSustainabilityProfile.upsert({
    where: { orgId },
    create: { orgId, ...sharedDataFields(data), isPublished: data.isPublished },
    update: { ...sharedDataFields(data), isPublished: data.isPublished },
  })

  await logAudit({
    orgId,
    userId,
    action: before ? "update" : "create",
    entityType: "OrganizationSustainabilityProfile",
    entityId: profile.id,
    before,
    after: profile,
  })

  return profile
}

/** Cross-tenant read — hardcodes isPublished: true, same discipline as lib/community-db.ts's getPublishedTradingProfile(). Never accept a caller-supplied where clause here. */
export function getPublishedSustainabilityProfile(orgId: string) {
  return prisma.organizationSustainabilityProfile.findFirst({ where: { orgId, isPublished: true } })
}

/** Same as getPublishedSustainabilityProfile(), plus the org's own public identity — for the public shareable profile page, which has no other way to know who this data belongs to. */
export function getPublishedSustainabilityProfileWithOrg(orgId: string) {
  return prisma.organizationSustainabilityProfile.findFirst({
    where: { orgId, isPublished: true },
    include: { org: { select: { id: true, name: true, country: true } } },
  })
}

// --- Path 2: a private supplier's questionnaire response ---

/**
 * Creates a new (append-only) sustainability data request for a private
 * supplier and emails its primary contact a public-token link — the exact
 * pattern lib/rfqs.ts's sendRfqToSuppliers() uses for RFQ invites. A
 * missing/failed email never blocks the request from existing; its public
 * link works regardless of whether the email arrived.
 */
export async function sendSustainabilityRequest(orgId: string, userId: string, supplierId: string) {
  const db = tenantDb(orgId)
  const supplier = await db.supplier.findUnique({ where: { id: supplierId }, include: { contacts: true } })
  if (!supplier) throw new SustainabilityError("Supplier not found", 404)
  if (supplier.linkedOrgId) {
    throw new SustainabilityError("This supplier is a real platform organization — view its own published sustainability profile instead of sending a questionnaire", 400)
  }

  const request = await db.supplierSustainabilityRequest.create({ data: { orgId, supplierId } })

  const org = await db.organization.findUnique({ where: { id: orgId }, select: { name: true } })
  const contact = supplier.contacts.find((c) => c.isPrimary && c.email) ?? supplier.contacts.find((c) => c.email)
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? ""

  if (contact?.email) {
    await sendSustainabilityRequestEmail(contact.email, {
      supplierName: supplier.name,
      orgName: org?.name ?? "A buyer on SupplyX",
      url: `${baseUrl}/sustainability/${request.publicToken}`,
    })
  }

  await logAudit({ orgId, userId, action: "send_sustainability_request", entityType: "Supplier", entityId: supplierId, after: { requestId: request.id } })

  return request
}

/**
 * The buyer's unified view of a supplier's sustainability data: if the
 * supplier is linked to a real platform organization, its OWN published
 * profile is the single source of truth (one org, one set of real
 * practices) — never the buyer's own private questionnaire history for it.
 * Otherwise, the buyer's own latest submitted questionnaire response.
 */
export async function getSupplierSustainabilityView(orgId: string, supplierId: string) {
  const db = tenantDb(orgId)
  const supplier = await db.supplier.findUnique({ where: { id: supplierId } })
  if (!supplier) throw new SustainabilityError("Supplier not found", 404)

  if (supplier.linkedOrgId) {
    const profile = await getPublishedSustainabilityProfile(supplier.linkedOrgId)
    return { source: "linked_organization" as const, profile, requests: [] as never[] }
  }

  const requests = await db.supplierSustainabilityRequest.findMany({
    where: { supplierId },
    orderBy: { sentAt: "desc" },
  })
  return { source: "questionnaire" as const, profile: null, requests }
}

// --- Public (no-login) questionnaire link ---

export async function getPublicSustainabilityRequest(token: string) {
  const request = await prisma.supplierSustainabilityRequest.findUnique({
    where: { publicToken: token },
    include: { supplier: { select: { name: true } }, org: { select: { name: true } } },
  })
  if (!request) return null
  return request
}

export async function submitPublicSustainabilityResponse(token: string, data: SustainabilityDataInput) {
  const request = await prisma.supplierSustainabilityRequest.findUnique({ where: { publicToken: token } })
  if (!request) throw new SustainabilityError("Request not found", 404)

  const updated = await prisma.supplierSustainabilityRequest.update({
    where: { id: request.id },
    data: { ...sharedDataFields(data), status: "SUBMITTED", submittedAt: new Date() },
  })

  await logAudit({
    orgId: request.orgId,
    userId: null,
    action: "submit_public_sustainability_response",
    entityType: "SupplierSustainabilityRequest",
    entityId: request.id,
    after: { submittedAt: updated.submittedAt },
  })

  return updated
}
