"use client"

import { useMutation } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { PublicQuotationInput } from "@/lib/validations/procurement"

export interface PublicRfqInvite {
  inviteId: string
  inviteStatus: string
  supplierName: string
  postedBy: string
  rfqId: string
  title: string
  status: string
  dueDate: string | null
  deliveryLocation: string | null
  requiredDeliveryDate: string | null
  paymentTermsRequested: string | null
  incoterm: string | null
  quotationValidityDays: number | null
  lines: { id: string; description: string; specification: string | null; qty: string; uom: string }[]
}

export function useSubmitPublicQuotation(token: string) {
  return useMutation({
    mutationFn: (data: PublicQuotationInput) =>
      apiFetch(`/api/v1/public/rfq-invites/${token}/quote`, { method: "POST", body: JSON.stringify(data) }),
  })
}
