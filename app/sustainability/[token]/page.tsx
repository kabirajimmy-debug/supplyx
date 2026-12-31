import { notFound } from "next/navigation"

import { getPublicSustainabilityRequest } from "@/lib/sustainability"
import { PublicSustainabilityForm } from "@/components/sustainability/public-sustainability-form"
import type { PublicSustainabilityRequest } from "@/hooks/use-public-sustainability"

function toDecimalString(value: unknown): string | null {
  return value == null ? null : String(value)
}

export default async function PublicSustainabilityPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const raw = await getPublicSustainabilityRequest(token)
  if (!raw) notFound()

  // Plain-serializable shape before crossing into the Client Component —
  // same discipline as app/rfq/[token]/page.tsx's getPublicRfqInvite() call
  // (Decimal/Date fields never cross the server/client boundary as-is).
  const request: PublicSustainabilityRequest = {
    id: raw.id,
    status: raw.status,
    supplier: raw.supplier,
    org: raw.org,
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
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">🌱 Sustainability Data Request</p>
        <h1 className="mt-1 text-2xl font-bold">{request.org.name} is requesting your ESG information</h1>
        <p className="text-sm text-ink-muted">As their supplier, {request.supplier.name}</p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6">
        <p className="mb-4 text-sm text-ink-muted">
          Answer only what you know — every field is optional. Your answers, verification status, and any evidence
          you attach are shown to {request.org.name} exactly as you enter them.
        </p>
        <PublicSustainabilityForm token={token} request={request} />
      </div>
    </div>
  )
}
