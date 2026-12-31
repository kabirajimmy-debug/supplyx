"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { OrganizationSustainabilityProfileInput } from "@/lib/validations/sustainability"

export interface SustainabilityData {
  renewableEnergyPercent: string | null
  energyConsumptionKwh: string | null
  waterConsumptionM3: string | null
  wasteGeneratedTonnes: string | null
  wasteRecycledPercent: string | null
  hazardousWasteTonnes: string | null
  environmentalCertifications: string[]
  environmentalNotes: string | null
  hasHumanRightsPolicy: boolean
  hasHealthSafetyPolicy: boolean
  workplaceInjuryRatePer100: string | null
  childLaborPolicyInPlace: boolean
  socialCertifications: string[]
  socialNotes: string | null
  hasAntiCorruptionPolicy: boolean
  hasCodeOfConduct: boolean
  lastAuditDate: string | null
  auditFindingsSummary: string | null
  governanceCertifications: string[]
  governanceNotes: string | null
  reportingPeriodStart: string | null
  reportingPeriodEnd: string | null
  verificationStatus: "SELF_DECLARED" | "THIRD_PARTY_VERIFIED"
  evidenceUrls: string[]
}

export interface OrganizationSustainabilityProfile extends SustainabilityData {
  id: string
  orgId: string
  isPublished: boolean
  createdAt: string
  updatedAt: string
}

/** Own org's sustainability profile — null if it hasn't created one yet. Not suspending: the profile page must render a "get started" state on null. */
export function useOwnSustainabilityProfile() {
  return useQuery({
    queryKey: ["sustainability", "profile"],
    queryFn: () => apiFetch<OrganizationSustainabilityProfile | null>("/api/v1/sustainability/profile"),
  })
}

export function useUpdateSustainabilityProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: OrganizationSustainabilityProfileInput) =>
      apiFetch<OrganizationSustainabilityProfile>("/api/v1/sustainability/profile", { method: "PUT", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["sustainability", "profile"] }),
  })
}

export interface SupplierSustainabilityRequest extends SustainabilityData {
  id: string
  supplierId: string
  publicToken: string
  status: "SENT" | "SUBMITTED"
  sentAt: string
  submittedAt: string | null
}

export interface SupplierSustainabilityView {
  source: "linked_organization" | "questionnaire"
  profile: OrganizationSustainabilityProfile | null
  requests: SupplierSustainabilityRequest[]
}

export function useSupplierSustainability(supplierId: string) {
  return useQuery({
    queryKey: ["suppliers", supplierId, "sustainability"],
    queryFn: () => apiFetch<SupplierSustainabilityView>(`/api/v1/suppliers/${supplierId}/sustainability`),
  })
}

export function useSendSustainabilityRequest(supplierId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch<SupplierSustainabilityRequest>(`/api/v1/suppliers/${supplierId}/sustainability`, { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["suppliers", supplierId, "sustainability"] }),
  })
}
