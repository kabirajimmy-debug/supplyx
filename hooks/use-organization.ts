"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { CompanyProfileInput } from "@/lib/validations/organization"

export interface CompanyProfile {
  id: string
  name: string
  address: string | null
  country: string | null
  phone: string | null
  email: string | null
  taxId: string | null
  currency: string
  legalName: string | null
  city: string | null
  postalCode: string | null
  website: string | null
  documentLocale: string | null
  defaultPaymentTerms: string | null
  bankName: string | null
  bankAccountName: string | null
  bankAccountNumber: string | null
  bankIban: string | null
  bankSwiftCode: string | null
  bankCountry: string | null
  documentFooter: string | null
  businessRegNumber: string | null
  tradeName: string | null
  invoiceFormat: string | null
  documentLogo: string | null
  allowSelfApproval: boolean
}

export function useCompanyProfile() {
  return useSuspenseQuery({
    queryKey: ["settings", "company"],
    queryFn: () => apiFetch<CompanyProfile>("/api/v1/settings/company"),
  })
}

export function useUpdateCompanyProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CompanyProfileInput) =>
      apiFetch("/api/v1/settings/company", { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["settings", "company"] }),
  })
}
