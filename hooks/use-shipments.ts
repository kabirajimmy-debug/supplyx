"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type {
  ShipmentInput,
  ShipmentUpdateInput,
  FreightCostInput,
  CustomsDocumentInput,
  ShipmentLegInput,
  ShipmentCargoLineInput,
  PortOperationEventInput,
} from "@/lib/validations/logistics"

export interface ShipmentListItem {
  id: string
  referenceNumber: string | null
  mode: string
  originPort: string
  destPort: string
  status: string
  etd: string | null
  eta: string | null
  createdAt: string
  po: { poNumber: string; supplier: { name: string } } | null
  containers: { containerNo: string; sealNo: string | null }[]
}

export interface TradeDocumentPoLine {
  id: string
  description: string
  qty: string
  unitPrice: string
  product: { hsCode: string | null; countryOfOrigin: string | null; uom: string; weightKg: string | null } | null
}

export interface TradeDocumentPo {
  id: string
  poNumber: string
  incoterms: string | null
  currency: string
  createdAt: string
  supplier: {
    id: string
    name: string
    country: string
    address: string | null
    taxId: string | null
    contacts: { name: string; email: string | null; phone: string | null; isPrimary: boolean }[]
  }
  quotation: {
    originInlandCost: string | null
    freightCost: string | null
    insuranceCost: string | null
    dutyCost: string | null
    portChargesCost: string | null
    destinationInlandCost: string | null
  } | null
  lines: TradeDocumentPoLine[]
  invoices: {
    invoiceNumber: string
    amount: string
    currency: string
    createdAt: string
    lines: { poLineId: string | null; qty: string; unitPrice: string }[]
  }[]
}

export interface ShipmentContainer {
  id: string
  containerNo: string
  sealNo: string | null
  containerType: string | null
  containerSize: string | null
  grossWeightKg: string | null
  tareWeightKg: string | null
  vgmKg: string | null
  loadingDate: string | null
  status: string | null
  condition: string | null
  temperatureC: number | null
  currentLocation: string | null
}

export interface ShipmentCargoLine {
  id: string
  poLineId: string | null
  description: string
  qty: string
  unit: string
  grossWeightKg: string | null
  netWeightKg: string | null
  volumeCbm: string | null
  hsCode: string | null
  hsDescription: string | null
  dutyRatePercent: string | null
  vatRatePercent: string | null
  exciseRatePercent: string | null
  requiredPermits: string | null
  importRestrictions: string | null
  countryOfOrigin: string | null
  packageType: string | null
  numberOfPackages: number | null
  dangerousGoods: boolean
  product: { name: string; sku: string } | null
}

export interface ShipmentLeg {
  id: string
  legNumber: number
  mode: string
  fromLocation: string
  toLocation: string
  carrier: { id: string; name: string } | null
  vehicleRegistration: string | null
  driverName: string | null
  vesselName: string | null
  voyageNumber: string | null
  flightNumber: string | null
  status: string
  etd: string | null
  eta: string | null
  atd: string | null
  ata: string | null
}

export interface PortOperationEvent {
  id: string
  eventType: string
  location: string | null
  referenceNumber: string | null
  notes: string | null
  recordedBy: { name: string } | null
  recordedAt: string
}

export interface AuditTrailEntry {
  id: string
  action: string
  entityType: string
  before: unknown
  after: unknown
  createdAt: string
  user: { name: string; email: string } | null
}

export interface ShipmentDetail extends ShipmentListItem {
  trackingRef: string | null
  shipmentType: string | null
  priority: string
  customerName: string | null
  bookingReference: string | null
  incoterm: string | null
  incotermLocation: string | null
  originCountry: string | null
  originCity: string | null
  originFacility: string | null
  originAddress: string | null
  originLat: number | null
  originLng: number | null
  destCountry: string | null
  destCity: string | null
  destFacility: string | null
  destAddress: string | null
  destLat: number | null
  destLng: number | null
  customsDeclarationNumber: string | null
  customsRegime: string | null
  customsStatus: string | null
  customsOffice: string | null
  customsProcedureCode: string | null
  customsReleaseNumber: string | null
  customsBroker: string | null
  customsClearanceDate: string | null
  masterBlNumber: string | null
  houseBlNumber: string | null
  exchangeRate: string | null
  dutiesAmount: string | null
  taxesAmount: string | null
  org: { name: string; address: string | null; country: string | null; phone: string | null; email: string | null; taxId: string | null }
  po: TradeDocumentPo | null
  carrier: { id: string; name: string; contactEmail: string | null; contactPhone: string | null } | null
  freightForwarder: { id: string; name: string; contactEmail: string | null; contactPhone: string | null } | null
  containers: ShipmentContainer[]
  cargoLines: ShipmentCargoLine[]
  legs: ShipmentLeg[]
  portOperationEvents: PortOperationEvent[]
  tradePermits: { id: string; type: string; permitNumber: string | null; expiryDate: string | null }[]
  milestones: { id: string; status: string; location: string | null; note: string | null; createdAt: string; recordedBy: { name: string } | null }[]
  documents: { id: string; type: string; fileUrl: string; fileName: string; createdAt: string }[]
  freightCosts: { id: string; type: string; amount: string; currency: string }[]
  checkpoints: { id: string; lat: number; lng: number; note: string | null; recordedAt: string }[]
  proofOfDelivery: { id: string; signatureDataUrl: string; signedByName: string | null; photoUrl: string | null; quantityDelivered: string | null; damageNotes: string | null; recordedAt: string } | null
}

export interface LandedCost {
  purchaseCost: number
  freight: number
  insurance: number
  duty: number
  tax: number
  handling: number
  other: number
  totalAdditionalCosts: number
  landedCost: number
}

export function useShipments() {
  return useSuspenseQuery({
    queryKey: ["shipments"],
    queryFn: () => apiFetch<{ shipments: ShipmentListItem[] }>("/api/v1/shipments"),
  })
}

export function useShipment(id: string) {
  return useSuspenseQuery({
    queryKey: ["shipments", id],
    queryFn: () => apiFetch<ShipmentDetail>(`/api/v1/shipments/${id}`),
  })
}

export function useLandedCost(id: string) {
  return useSuspenseQuery({
    queryKey: ["shipments", id, "landed-cost"],
    queryFn: () => apiFetch<LandedCost>(`/api/v1/shipments/${id}/landed-cost`),
  })
}

export function useCreateShipment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: ShipmentInput) => apiFetch("/api/v1/shipments", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shipments"] }),
  })
}

export function useAdvanceShipment(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch(`/api/v1/shipments/${id}/advance`, { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shipments"] }),
  })
}

/** General shipment-info update (customs, incoterms, forwarder, priority, ...) — separate from useAssignCarrier only in intent, both hit the same PATCH endpoint. */
export function useUpdateShipment(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: ShipmentUpdateInput) => apiFetch(`/api/v1/shipments/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shipments", id] }),
  })
}

export function useAddFreightCost(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: FreightCostInput) =>
      apiFetch(`/api/v1/shipments/${id}/freight-costs`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["shipments", id] })
      queryClient.invalidateQueries({ queryKey: ["shipments", id, "landed-cost"] })
    },
  })
}

export function useAddCustomsDocument(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CustomsDocumentInput) =>
      apiFetch(`/api/v1/shipments/${id}/documents`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shipments", id] }),
  })
}

export function useAddShipmentLeg(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: ShipmentLegInput) => apiFetch(`/api/v1/shipments/${id}/legs`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shipments", id] }),
  })
}

export function useUpdateShipmentLeg(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ legId, ...data }: { legId: string; status?: string; atd?: string; ata?: string }) =>
      apiFetch(`/api/v1/shipments/${id}/legs/${legId}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shipments", id] }),
  })
}

export function useDeleteShipmentLeg(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (legId: string) => apiFetch(`/api/v1/shipments/${id}/legs/${legId}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shipments", id] }),
  })
}

export function useAddCargoLine(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: ShipmentCargoLineInput) =>
      apiFetch(`/api/v1/shipments/${id}/cargo-lines`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shipments", id] }),
  })
}

export function useDeleteCargoLine(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (lineId: string) => apiFetch(`/api/v1/shipments/${id}/cargo-lines/${lineId}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shipments", id] }),
  })
}

export function useAddPortEvent(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: PortOperationEventInput) =>
      apiFetch(`/api/v1/shipments/${id}/port-events`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shipments", id] }),
  })
}

export function useDeletePortEvent(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (eventId: string) => apiFetch(`/api/v1/shipments/${id}/port-events/${eventId}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shipments", id] }),
  })
}

export function useShipmentAuditTrail(id: string) {
  return useSuspenseQuery({
    queryKey: ["shipments", id, "audit-trail"],
    queryFn: () => apiFetch<{ entries: AuditTrailEntry[] }>(`/api/v1/shipments/${id}/audit-trail`),
  })
}
