import { notFound } from "next/navigation"

import { getPublishedSustainabilityProfileWithOrg } from "@/lib/sustainability"
import { PublicSustainabilityProfileView } from "@/components/sustainability/public-profile-view"
import type { SustainabilityData } from "@/hooks/use-sustainability"

function toDecimalString(value: unknown): string | null {
  return value == null ? null : String(value)
}

/**
 * A public, no-login showcase page for one organization's PUBLISHED
 * sustainability profile — this is what makes "share this as a link"
 * possible: publishing on /dashboard/sustainability/profile controls
 * whether anything renders here at all (getPublishedSustainabilityProfileWithOrg
 * hardcodes isPublished: true), not who has the URL. An unpublished or
 * nonexistent org's page 404s identically, so the URL's existence never
 * confirms whether an org has even created a profile.
 */
export default async function PublicSustainabilityCompanyPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const raw = await getPublishedSustainabilityProfileWithOrg(orgId)
  if (!raw) notFound()

  const data: SustainabilityData = {
    renewableEnergyPercent: toDecimalString(raw.renewableEnergyPercent),
    energyConsumptionKwh: toDecimalString(raw.energyConsumptionKwh),
    waterConsumptionM3: toDecimalString(raw.waterConsumptionM3),
    wasteGeneratedTonnes: toDecimalString(raw.wasteGeneratedTonnes),
    wasteRecycledPercent: toDecimalString(raw.wasteRecycledPercent),
    hazardousWasteTonnes: toDecimalString(raw.hazardousWasteTonnes),
    environmentalCertifications: raw.environmentalCertifications,
    environmentalNotes: raw.environmentalNotes,
    hasHumanRightsPolicy: raw.hasHumanRightsPolicy,
    hasHealthSafetyPolicy: raw.hasHealthSafetyPolicy,
    workplaceInjuryRatePer100: toDecimalString(raw.workplaceInjuryRatePer100),
    childLaborPolicyInPlace: raw.childLaborPolicyInPlace,
    socialCertifications: raw.socialCertifications,
    socialNotes: raw.socialNotes,
    hasAntiCorruptionPolicy: raw.hasAntiCorruptionPolicy,
    hasCodeOfConduct: raw.hasCodeOfConduct,
    lastAuditDate: raw.lastAuditDate?.toISOString() ?? null,
    auditFindingsSummary: raw.auditFindingsSummary,
    governanceCertifications: raw.governanceCertifications,
    governanceNotes: raw.governanceNotes,
    reportingPeriodStart: raw.reportingPeriodStart?.toISOString() ?? null,
    reportingPeriodEnd: raw.reportingPeriodEnd?.toISOString() ?? null,
    verificationStatus: raw.verificationStatus,
    evidenceUrls: raw.evidenceUrls,
  }

  return (
    <div className="mx-auto min-h-screen max-w-3xl bg-background px-4 py-10 text-ink">
      <div className="mb-6 text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">🌱 Sustainability Profile</p>
        <h1 className="mt-1 text-2xl font-bold">{raw.org.name}</h1>
        {raw.org.country && <p className="text-sm text-ink-muted">{raw.org.country}</p>}
      </div>
      <PublicSustainabilityProfileView data={data} />
    </div>
  )
}
