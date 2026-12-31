import { Leaf, Users, Scale, FileText } from "lucide-react"
import { StatusBadge } from "@/components/status-badge"
import type { SustainabilityData } from "@/hooks/use-sustainability"

const VERIFICATION_TONE = {
  SELF_DECLARED: "faint",
  THIRD_PARTY_VERIFIED: "success",
} as const

function Field({ label, value }: { label: string; value: string | null }) {
  if (!value) return null
  return (
    <div>
      <p className="text-xs text-ink-faint">{label}</p>
      <p className="font-medium text-ink">{value}</p>
    </div>
  )
}

function TagList({ items }: { items: string[] }) {
  if (items.length === 0) return <p className="text-sm text-ink-faint">None reported.</p>
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <span key={item} className="rounded-full bg-muted px-3 py-1 text-xs text-ink-muted">
          {item}
        </span>
      ))}
    </div>
  )
}

/** A read-only, public showcase of one organization's PUBLISHED sustainability data — every figure shown exactly as the org entered it, with its verification status never upgraded or implied beyond what's actually on record. */
export function PublicSustainabilityProfileView({ data }: { data: SustainabilityData }) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between rounded-2xl border border-border bg-card p-4">
        <span className="text-sm text-ink-muted">Verification</span>
        <StatusBadge
          label={data.verificationStatus === "THIRD_PARTY_VERIFIED" ? "Third-party verified" : "Self-declared"}
          tone={VERIFICATION_TONE[data.verificationStatus]}
        />
      </div>

      {(data.reportingPeriodStart || data.reportingPeriodEnd) && (
        <p className="text-sm text-ink-muted">
          Reporting period: {data.reportingPeriodStart ? new Date(data.reportingPeriodStart).toLocaleDateString() : "—"} to{" "}
          {data.reportingPeriodEnd ? new Date(data.reportingPeriodEnd).toLocaleDateString() : "—"}
        </p>
      )}

      <div className="rounded-2xl border border-border bg-card p-6">
        <h2 className="mb-4 flex items-center gap-2 text-base font-semibold">
          <Leaf className="size-4 text-success" /> Environmental
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Renewable energy share" value={data.renewableEnergyPercent ? `${data.renewableEnergyPercent}%` : null} />
          <Field label="Energy consumption" value={data.energyConsumptionKwh ? `${data.energyConsumptionKwh} kWh` : null} />
          <Field label="Water consumption" value={data.waterConsumptionM3 ? `${data.waterConsumptionM3} m³` : null} />
          <Field label="Waste generated" value={data.wasteGeneratedTonnes ? `${data.wasteGeneratedTonnes} tonnes` : null} />
          <Field label="Waste recycled" value={data.wasteRecycledPercent ? `${data.wasteRecycledPercent}%` : null} />
          <Field label="Hazardous waste" value={data.hazardousWasteTonnes ? `${data.hazardousWasteTonnes} tonnes` : null} />
        </div>
        {data.environmentalNotes && <p className="mt-4 text-sm text-ink-muted">{data.environmentalNotes}</p>}
        <div className="mt-4">
          <p className="mb-2 text-xs text-ink-faint">Certifications</p>
          <TagList items={data.environmentalCertifications} />
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6">
        <h2 className="mb-4 flex items-center gap-2 text-base font-semibold">
          <Users className="size-4 text-info" /> Social
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 text-sm">
          <p>Human rights policy: <span className="font-medium text-ink">{data.hasHumanRightsPolicy ? "Yes" : "Not reported"}</span></p>
          <p>Health &amp; safety policy: <span className="font-medium text-ink">{data.hasHealthSafetyPolicy ? "Yes" : "Not reported"}</span></p>
          <p>Child/forced-labor policy: <span className="font-medium text-ink">{data.childLaborPolicyInPlace ? "Yes" : "Not reported"}</span></p>
          {data.workplaceInjuryRatePer100 && <p>Workplace injury rate: <span className="font-medium text-ink">{data.workplaceInjuryRatePer100} per 100 workers</span></p>}
        </div>
        {data.socialNotes && <p className="mt-4 text-sm text-ink-muted">{data.socialNotes}</p>}
        <div className="mt-4">
          <p className="mb-2 text-xs text-ink-faint">Certifications</p>
          <TagList items={data.socialCertifications} />
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6">
        <h2 className="mb-4 flex items-center gap-2 text-base font-semibold">
          <Scale className="size-4 text-violet" /> Governance
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 text-sm">
          <p>Anti-corruption policy: <span className="font-medium text-ink">{data.hasAntiCorruptionPolicy ? "Yes" : "Not reported"}</span></p>
          <p>Supplier code of conduct: <span className="font-medium text-ink">{data.hasCodeOfConduct ? "Yes" : "Not reported"}</span></p>
          {data.lastAuditDate && <p>Last audit: <span className="font-medium text-ink">{new Date(data.lastAuditDate).toLocaleDateString()}</span></p>}
        </div>
        {data.auditFindingsSummary && <p className="mt-4 text-sm text-ink-muted">{data.auditFindingsSummary}</p>}
        {data.governanceNotes && <p className="mt-2 text-sm text-ink-muted">{data.governanceNotes}</p>}
        <div className="mt-4">
          <p className="mb-2 text-xs text-ink-faint">Certifications</p>
          <TagList items={data.governanceCertifications} />
        </div>
      </div>

      {data.evidenceUrls.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-6">
          <h2 className="mb-4 flex items-center gap-2 text-base font-semibold">
            <FileText className="size-4" /> Evidence
          </h2>
          <div className="space-y-2">
            {data.evidenceUrls.map((url, i) => (
              <a key={url} href={url} target="_blank" rel="noreferrer" className="block text-sm text-brand hover:underline">
                Evidence document {i + 1}
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
