import { z } from "zod"

/**
 * The shared Environmental/Social/Governance field shape used by both
 * sustainability data-capture paths (lib/sustainability.ts): a real
 * organization's own OrganizationSustainabilityProfile, and a private
 * supplier's SupplierSustainabilityRequest response. Every field is
 * optional — a respondent answers what they actually know; nothing here is
 * ever defaulted to a number/boolean that implies an unanswered question
 * was answered.
 */
export const sustainabilityDataSchema = z.object({
  // Environmental
  renewableEnergyPercent: z.number().min(0).max(100).optional().nullable(),
  energyConsumptionKwh: z.number().nonnegative().optional().nullable(),
  waterConsumptionM3: z.number().nonnegative().optional().nullable(),
  wasteGeneratedTonnes: z.number().nonnegative().optional().nullable(),
  wasteRecycledPercent: z.number().min(0).max(100).optional().nullable(),
  hazardousWasteTonnes: z.number().nonnegative().optional().nullable(),
  environmentalCertifications: z.array(z.string()),
  environmentalNotes: z.string().optional().or(z.literal("")),

  // Social
  hasHumanRightsPolicy: z.boolean(),
  hasHealthSafetyPolicy: z.boolean(),
  workplaceInjuryRatePer100: z.number().nonnegative().optional().nullable(),
  childLaborPolicyInPlace: z.boolean(),
  socialCertifications: z.array(z.string()),
  socialNotes: z.string().optional().or(z.literal("")),

  // Governance
  hasAntiCorruptionPolicy: z.boolean(),
  hasCodeOfConduct: z.boolean(),
  lastAuditDate: z.string().optional().or(z.literal("")),
  auditFindingsSummary: z.string().optional().or(z.literal("")),
  governanceCertifications: z.array(z.string()),
  governanceNotes: z.string().optional().or(z.literal("")),

  // Provenance
  reportingPeriodStart: z.string().optional().or(z.literal("")),
  reportingPeriodEnd: z.string().optional().or(z.literal("")),
  verificationStatus: z.enum(["SELF_DECLARED", "THIRD_PARTY_VERIFIED"]),
  evidenceUrls: z.array(z.string()),
})

export type SustainabilityDataInput = z.infer<typeof sustainabilityDataSchema>

/** The org's own profile additionally has the publish gate — never present on a supplier's questionnaire response, which is always visible to the buyer who requested it the moment it's submitted. */
export const organizationSustainabilityProfileSchema = sustainabilityDataSchema.extend({
  isPublished: z.boolean(),
})

export type OrganizationSustainabilityProfileInput = z.infer<typeof organizationSustainabilityProfileSchema>

/**
 * A plain-string form-draft shape for the shared sustainability fields UI
 * (components/sustainability/sustainability-fields-form.tsx) — every
 * numeric field is a string for easy controlled-input binding, converted to
 * a real number only at submit time via draftToInput(). Used identically by
 * the org's own profile form and the public supplier questionnaire.
 */
export interface SustainabilityFormDraft {
  renewableEnergyPercent: string
  energyConsumptionKwh: string
  waterConsumptionM3: string
  wasteGeneratedTonnes: string
  wasteRecycledPercent: string
  hazardousWasteTonnes: string
  environmentalCertifications: string[]
  environmentalNotes: string
  hasHumanRightsPolicy: boolean
  hasHealthSafetyPolicy: boolean
  workplaceInjuryRatePer100: string
  childLaborPolicyInPlace: boolean
  socialCertifications: string[]
  socialNotes: string
  hasAntiCorruptionPolicy: boolean
  hasCodeOfConduct: boolean
  lastAuditDate: string
  auditFindingsSummary: string
  governanceCertifications: string[]
  governanceNotes: string
  reportingPeriodStart: string
  reportingPeriodEnd: string
  verificationStatus: "SELF_DECLARED" | "THIRD_PARTY_VERIFIED"
  evidenceUrls: string[]
}

export const EMPTY_SUSTAINABILITY_DRAFT: SustainabilityFormDraft = {
  renewableEnergyPercent: "",
  energyConsumptionKwh: "",
  waterConsumptionM3: "",
  wasteGeneratedTonnes: "",
  wasteRecycledPercent: "",
  hazardousWasteTonnes: "",
  environmentalCertifications: [],
  environmentalNotes: "",
  hasHumanRightsPolicy: false,
  hasHealthSafetyPolicy: false,
  workplaceInjuryRatePer100: "",
  childLaborPolicyInPlace: false,
  socialCertifications: [],
  socialNotes: "",
  hasAntiCorruptionPolicy: false,
  hasCodeOfConduct: false,
  lastAuditDate: "",
  auditFindingsSummary: "",
  governanceCertifications: [],
  governanceNotes: "",
  reportingPeriodStart: "",
  reportingPeriodEnd: "",
  verificationStatus: "SELF_DECLARED",
  evidenceUrls: [],
}

function numOrNull(v: string): number | null {
  return v.trim() === "" ? null : Number(v)
}

export function draftToInput(draft: SustainabilityFormDraft): SustainabilityDataInput {
  return {
    ...draft,
    renewableEnergyPercent: numOrNull(draft.renewableEnergyPercent),
    energyConsumptionKwh: numOrNull(draft.energyConsumptionKwh),
    waterConsumptionM3: numOrNull(draft.waterConsumptionM3),
    wasteGeneratedTonnes: numOrNull(draft.wasteGeneratedTonnes),
    wasteRecycledPercent: numOrNull(draft.wasteRecycledPercent),
    hazardousWasteTonnes: numOrNull(draft.hazardousWasteTonnes),
    workplaceInjuryRatePer100: numOrNull(draft.workplaceInjuryRatePer100),
  }
}

/** Loads a previously-saved record (numbers may arrive as Prisma Decimal strings) back into editable form-draft strings. */
export function dataToDraft(data: {
  renewableEnergyPercent?: string | number | null
  energyConsumptionKwh?: string | number | null
  waterConsumptionM3?: string | number | null
  wasteGeneratedTonnes?: string | number | null
  wasteRecycledPercent?: string | number | null
  hazardousWasteTonnes?: string | number | null
  environmentalCertifications?: string[]
  environmentalNotes?: string | null
  hasHumanRightsPolicy?: boolean
  hasHealthSafetyPolicy?: boolean
  workplaceInjuryRatePer100?: string | number | null
  childLaborPolicyInPlace?: boolean
  socialCertifications?: string[]
  socialNotes?: string | null
  hasAntiCorruptionPolicy?: boolean
  hasCodeOfConduct?: boolean
  lastAuditDate?: string | null
  auditFindingsSummary?: string | null
  governanceCertifications?: string[]
  governanceNotes?: string | null
  reportingPeriodStart?: string | null
  reportingPeriodEnd?: string | null
  verificationStatus?: "SELF_DECLARED" | "THIRD_PARTY_VERIFIED"
  evidenceUrls?: string[]
}): SustainabilityFormDraft {
  return {
    renewableEnergyPercent: data.renewableEnergyPercent != null ? String(data.renewableEnergyPercent) : "",
    energyConsumptionKwh: data.energyConsumptionKwh != null ? String(data.energyConsumptionKwh) : "",
    waterConsumptionM3: data.waterConsumptionM3 != null ? String(data.waterConsumptionM3) : "",
    wasteGeneratedTonnes: data.wasteGeneratedTonnes != null ? String(data.wasteGeneratedTonnes) : "",
    wasteRecycledPercent: data.wasteRecycledPercent != null ? String(data.wasteRecycledPercent) : "",
    hazardousWasteTonnes: data.hazardousWasteTonnes != null ? String(data.hazardousWasteTonnes) : "",
    environmentalCertifications: data.environmentalCertifications ?? [],
    environmentalNotes: data.environmentalNotes ?? "",
    hasHumanRightsPolicy: data.hasHumanRightsPolicy ?? false,
    hasHealthSafetyPolicy: data.hasHealthSafetyPolicy ?? false,
    workplaceInjuryRatePer100: data.workplaceInjuryRatePer100 != null ? String(data.workplaceInjuryRatePer100) : "",
    childLaborPolicyInPlace: data.childLaborPolicyInPlace ?? false,
    socialCertifications: data.socialCertifications ?? [],
    socialNotes: data.socialNotes ?? "",
    hasAntiCorruptionPolicy: data.hasAntiCorruptionPolicy ?? false,
    hasCodeOfConduct: data.hasCodeOfConduct ?? false,
    lastAuditDate: data.lastAuditDate ? data.lastAuditDate.slice(0, 10) : "",
    auditFindingsSummary: data.auditFindingsSummary ?? "",
    governanceCertifications: data.governanceCertifications ?? [],
    governanceNotes: data.governanceNotes ?? "",
    reportingPeriodStart: data.reportingPeriodStart ? data.reportingPeriodStart.slice(0, 10) : "",
    reportingPeriodEnd: data.reportingPeriodEnd ? data.reportingPeriodEnd.slice(0, 10) : "",
    verificationStatus: data.verificationStatus ?? "SELF_DECLARED",
    evidenceUrls: data.evidenceUrls ?? [],
  }
}

export const DEFAULT_SUSTAINABILITY_DATA: SustainabilityDataInput = {
  renewableEnergyPercent: null,
  energyConsumptionKwh: null,
  waterConsumptionM3: null,
  wasteGeneratedTonnes: null,
  wasteRecycledPercent: null,
  hazardousWasteTonnes: null,
  environmentalCertifications: [],
  environmentalNotes: "",
  hasHumanRightsPolicy: false,
  hasHealthSafetyPolicy: false,
  workplaceInjuryRatePer100: null,
  childLaborPolicyInPlace: false,
  socialCertifications: [],
  socialNotes: "",
  hasAntiCorruptionPolicy: false,
  hasCodeOfConduct: false,
  lastAuditDate: "",
  auditFindingsSummary: "",
  governanceCertifications: [],
  governanceNotes: "",
  reportingPeriodStart: "",
  reportingPeriodEnd: "",
  verificationStatus: "SELF_DECLARED",
  evidenceUrls: [],
}
