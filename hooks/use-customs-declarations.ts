"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { CustomsDeclarationInput, CustomsDeclarationUpdateInput, CustomsDeclarationDocumentInput } from "@/lib/validations/customs"
import type { ValidationItem } from "@/lib/customs-validation"

export interface CustomsDeclarationListItem {
  id: string
  declarationNumber: string
  version: number
  declarationType: string
  status: string
  onHold: boolean
  exporterName: string | null
  consigneeName: string | null
  countryOfOrigin: string | null
  countryOfDestination: string | null
  totalPayable: string | null
  totalItems: number | null
  shipmentId: string | null
  createdAt: string
  updatedAt: string
}

export interface CustomsDeclarationLineDetail {
  id: string
  itemNumber: number
  productId: string | null
  poLineId: string | null
  shipmentCargoLineId: string | null
  description: string
  marksAndNumbers: string | null
  packageType: string | null
  numberOfPackages: number | null
  containerNumber: string | null
  hsCode: string | null
  hsDescription: string | null
  countryOfOrigin: string | null
  countryOfExport: string | null
  qty: string
  unit: string
  grossWeightKg: string | null
  netWeightKg: string | null
  volumeCbm: string | null
  supplementaryQty: string | null
  supplementaryUnit: string | null
  dangerousGoods: boolean
  procedureCode: string | null
  preferenceCode: string | null
  quotaCode: string | null
  previousDocumentRef: string | null
  supportingDocumentRef: string | null
  permitReference: string | null
  requiredPermits: string | null
  importRestrictions: string | null
  incoterm: string | null
  invoiceValue: string | null
  invoiceCurrency: string | null
  exchangeRate: string | null
  customsValue: string | null
  statisticalValue: string | null
  dutyRatePercent: string | null
  vatRatePercent: string | null
  exciseRatePercent: string | null
  otherLevyRatePercent: string | null
  otherLevyLabel: string | null
  dutyAmount: string | null
  vatAmount: string | null
  exciseAmount: string | null
  otherLevyAmount: string | null
  lineTaxTotal: string | null
}

export interface CustomsDeclarationDocumentDetail {
  id: string
  type: string
  fileUrl: string
  fileName: string
  documentNumber: string | null
  issuingAuthority: string | null
  issueDate: string | null
  expiryDate: string | null
  isMandatory: boolean
  notes: string | null
  createdAt: string
}

export interface CustomsDeclarationDetail extends CustomsDeclarationListItem {
  declarationModel: string | null
  isCurrentVersion: boolean
  previousVersionId: string | null
  rootDeclarationId: string | null
  amendmentReason: string | null
  supersededAt: string | null
  verifyToken: string
  holdReason: string | null
  heldAt: string | null
  holdReleasedAt: string | null

  officeOfDestination: string | null
  officeOfDestinationCode: string | null
  officeOfEntry: string | null
  borderCrossing: string | null
  portOfLoading: string | null
  portOfDischarge: string | null
  placeOfLoading: string | null
  placeOfUnloading: string | null
  countryOfExport: string | null
  customsProcedureCode: string | null
  previousDocumentReference: string | null

  exporterSupplierId: string | null
  exporterSupplier: { id: string; name: string; country: string } | null
  exporterAddress: string | null
  exporterCity: string | null
  exporterCountry: string | null
  exporterTaxId: string | null
  exporterContact: string | null

  consigneeAddress: string | null
  consigneeCity: string | null
  consigneeCountry: string | null
  consigneeTaxId: string | null
  consigneeContact: string | null

  declarantAgentId: string | null
  declarantAgent: { id: string; name: string; carrierType: string | null } | null
  declarantName: string | null
  declarantAddress: string | null
  declarantTaxId: string | null
  declarantRepresentationType: string | null
  declarantLicenseNumber: string | null
  declarationPlace: string | null
  declarationDate: string | null

  modeOfTransport: string | null
  inlandModeOfTransport: string | null
  vehicleRegistration: string | null
  trailerNumber: string | null
  driverName: string | null
  driverIdNumber: string | null
  transportNationality: string | null
  vesselName: string | null
  voyageNumber: string | null
  flightNumber: string | null
  masterBlNumber: string | null
  houseBlNumber: string | null
  airWaybillNumber: string | null
  cmrNumber: string | null
  containerNumbers: string | null
  sealNumbers: string | null
  transporterCarrierId: string | null
  transporterCarrier: { id: string; name: string } | null

  incoterm: string | null
  incotermLocation: string | null
  natureOfTransaction: string | null
  invoiceNumber: string | null
  invoiceDate: string | null
  invoiceCurrency: string | null
  invoiceAmount: string | null
  declarationCurrency: string | null
  exchangeRate: string | null
  freightAmount: string | null
  insuranceAmount: string | null
  otherChargesAmount: string | null
  apportionmentBasis: string

  totalGrossWeightKg: string | null
  totalNetWeightKg: string | null
  totalPackages: number | null
  marksAndNumbersSummary: string | null

  totalCustomsValue: string | null
  totalStatisticalValue: string | null
  totalDuty: string | null
  totalVat: string | null
  totalExcise: string | null
  totalOtherLevies: string | null
  totalTaxes: string | null
  assessmentSnapshot: unknown
  assessedAt: string | null
  internalAssessmentRef: string | null

  paymentMode: string | null
  bankName: string | null
  paymentReference: string | null
  assessmentNumber: string | null
  receiptNumber: string | null
  guarantee: string | null
  guaranteeReference: string | null
  totalFees: string | null
  paymentStatus: string
  paidAmount: string | null
  paidAt: string | null

  authorityReferenceNumber: string | null
  authorityReferenceSource: string | null
  authorityResponseAt: string | null
  officialUseNotes: string | null

  submittedAt: string | null
  validatedAt: string | null
  reviewStartedAt: string | null
  releasedAt: string | null
  clearedAt: string | null
  cancelledAt: string | null
  cancelReason: string | null

  poId: string | null
  notes: string | null
  shipment: { id: string; referenceNumber: string | null; mode: string; originPort: string; destPort: string } | null
  createdBy: { id: string; name: string } | null
  org: { name: string }

  lines: CustomsDeclarationLineDetail[]
  documents: CustomsDeclarationDocumentDetail[]
}

export interface DeclarationVersion {
  id: string
  version: number
  isCurrentVersion: boolean
  status: string
  amendmentReason: string | null
  createdAt: string
  supersededAt: string | null
}

export function useCustomsDeclarations(filters?: { type?: string; status?: string; q?: string; shipmentId?: string }) {
  const params = new URLSearchParams()
  if (filters?.type) params.set("type", filters.type)
  if (filters?.status) params.set("status", filters.status)
  if (filters?.q) params.set("q", filters.q)
  if (filters?.shipmentId) params.set("shipmentId", filters.shipmentId)
  const qs = params.toString()

  return useSuspenseQuery({
    queryKey: ["customs-declarations", filters ?? {}],
    queryFn: () => apiFetch<{ declarations: CustomsDeclarationListItem[] }>(`/api/v1/customs/declarations${qs ? `?${qs}` : ""}`),
  })
}

export function useCustomsDeclaration(id: string) {
  return useSuspenseQuery({
    queryKey: ["customs-declarations", id],
    queryFn: () => apiFetch<CustomsDeclarationDetail>(`/api/v1/customs/declarations/${id}`),
  })
}

export function useDeclarationVersions(id: string) {
  return useSuspenseQuery({
    queryKey: ["customs-declarations", id, "versions"],
    queryFn: () => apiFetch<{ versions: DeclarationVersion[] }>(`/api/v1/customs/declarations/${id}/versions`),
  })
}

export function useCreateCustomsDeclaration() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: Partial<CustomsDeclarationInput> & { fromShipmentId?: string }) =>
      apiFetch<CustomsDeclarationDetail>("/api/v1/customs/declarations", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["customs-declarations"] }),
  })
}

export function useUpdateCustomsDeclaration(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CustomsDeclarationUpdateInput) =>
      apiFetch<CustomsDeclarationDetail>(`/api/v1/customs/declarations/${id}`, { method: "PUT", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customs-declarations", id] })
      queryClient.invalidateQueries({ queryKey: ["customs-declarations"] })
    },
  })
}

export function useDeleteCustomsDeclaration() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/api/v1/customs/declarations/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["customs-declarations"] }),
  })
}

export function useValidateDeclaration(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiFetch<{ items: ValidationItem[]; canSubmit: boolean; declaration: CustomsDeclarationDetail | null }>(
        `/api/v1/customs/declarations/${id}/validate`,
        { method: "POST" }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customs-declarations", id] })
      queryClient.invalidateQueries({ queryKey: ["customs-declarations"] })
    },
  })
}

/** One factory for every simple status transition — submit/release/clear/unhold all take no body. */
function useSimpleTransition(id: string, action: "submit" | "release" | "clear" | "unhold") {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch<CustomsDeclarationDetail>(`/api/v1/customs/declarations/${id}/${action}`, { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customs-declarations", id] })
      queryClient.invalidateQueries({ queryKey: ["customs-declarations"] })
    },
  })
}

export function useSubmitDeclaration(id: string) {
  return useSimpleTransition(id, "submit")
}

export function useReleaseDeclaration(id: string) {
  return useSimpleTransition(id, "release")
}

export function useClearDeclaration(id: string) {
  return useSimpleTransition(id, "clear")
}

export function useUnholdDeclaration(id: string) {
  return useSimpleTransition(id, "unhold")
}

export function useAssessDeclaration(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch<CustomsDeclarationDetail>(`/api/v1/customs/declarations/${id}/assess`, { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customs-declarations", id] })
      queryClient.invalidateQueries({ queryKey: ["customs-declarations"] })
      queryClient.invalidateQueries({ queryKey: ["customs-dashboard"] })
    },
  })
}

export function useRecordPayment(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { paymentMode?: string; bankName?: string; paymentReference?: string; receiptNumber?: string; paidAmount?: number }) =>
      apiFetch<CustomsDeclarationDetail>(`/api/v1/customs/declarations/${id}/payment`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customs-declarations", id] })
      queryClient.invalidateQueries({ queryKey: ["customs-declarations"] })
    },
  })
}

export function useHoldDeclaration(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (holdReason: string) =>
      apiFetch<CustomsDeclarationDetail>(`/api/v1/customs/declarations/${id}/hold`, { method: "POST", body: JSON.stringify({ holdReason }) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customs-declarations", id] })
      queryClient.invalidateQueries({ queryKey: ["customs-declarations"] })
    },
  })
}

export function useCancelDeclaration(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (cancelReason: string) =>
      apiFetch<CustomsDeclarationDetail>(`/api/v1/customs/declarations/${id}/cancel`, { method: "POST", body: JSON.stringify({ cancelReason }) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customs-declarations", id] })
      queryClient.invalidateQueries({ queryKey: ["customs-declarations"] })
    },
  })
}

export function useAmendDeclaration(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (amendmentReason: string) =>
      apiFetch<CustomsDeclarationDetail>(`/api/v1/customs/declarations/${id}/amend`, { method: "POST", body: JSON.stringify({ amendmentReason }) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customs-declarations"] })
    },
  })
}

export function useAddDeclarationDocument(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CustomsDeclarationDocumentInput) =>
      apiFetch(`/api/v1/customs/declarations/${id}/documents`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["customs-declarations", id] }),
  })
}

export function useDeleteDeclarationDocument(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (docId: string) => apiFetch(`/api/v1/customs/declarations/${id}/documents/${docId}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["customs-declarations", id] }),
  })
}
