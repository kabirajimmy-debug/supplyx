"use client"

import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type {
  BomInput,
  ProductionOrderInput,
  RoutingInput,
  WorkCenterInput,
  IssueMaterialsInput,
  CompleteProductionOrderInput,
  CompleteOperationInput,
} from "@/lib/validations/manufacturing"

export interface BomListItem {
  id: string
  productId: string
  version: string
  product: { name: string; sku: string }
  components: { id: string; qtyPer: string; uom: string; componentProduct: { name: string; sku: string } }[]
  byProducts: { id: string; productId: string; qtyPer: string; description: string | null; product: { name: string; sku: string } }[]
}

export interface WorkCenter {
  id: string
  name: string
  description: string | null
  laborRatePerHour: string | null
  machineRatePerHour: string | null
}

export interface RoutingStep {
  id: string
  stepOrder: number
  workCenterId: string
  workCenter: { name: string }
  description: string | null
  standardMinutes: number | null
}

export interface RoutingListItem {
  id: string
  productId: string
  name: string
  product: { name: string; sku: string }
  steps: RoutingStep[]
}

export interface ProductionOrderOperation {
  id: string
  stepOrder: number
  workCenterId: string
  workCenter: { name: string; equipment: { id: string; name: string; status: string }[] }
  description: string | null
  standardMinutes: number | null
  status: string
  actualMinutes: number | null
  setupMinutes: number | null
  downtimeMinutes: number | null
  startedAt: string | null
  completedAt: string | null
  qualityInspectionRequired: boolean
  qualityStatus: string | null
  qualityNotes: string | null
}

export interface ProductionOrderListItem {
  id: string
  orderNumber: string | null
  qty: string
  scrapQty: string
  status: string
  productionType: string
  priority: string
  createdAt: string
  product: { name: string; sku: string }
  warehouse: { name: string }
}

export interface ProductionOrderDetail extends ProductionOrderListItem {
  product: { id: string; name: string; sku: string; uom: string }
  warehouse: { id: string; name: string }
  finishedGoodsWarehouse: { id: string; name: string } | null
  routing: { id: string; name: string } | null
  plannedStartDate: string | null
  plannedCompletionDate: string | null
  customerDeliveryDate: string | null
  schedulingMode: string
  materialReservationMode: string
  bom: {
    components: { componentProductId: string; qtyPer: string; uom: string; componentProduct: { name: string; sku: string } }[]
    byProducts: { productId: string; qtyPer: string; description: string | null; product: { name: string; sku: string } }[]
  }
  materialIssues: {
    id: string
    qtyIssued: string
    componentProduct: { name: string; sku: string }
    lotNumber: string | null
    batchNumber: string | null
    serialNumber: string | null
    scrapQty: string
    scrapReason: string | null
  }[]
  operations: ProductionOrderOperation[]
  finishedGoodsBatchNumber: string | null
  finishedGoodsLotNumber: string | null
  serialNumberRangeStart: string | null
  serialNumberRangeEnd: string | null
  manufacturingDate: string | null
  expiryDate: string | null
}

export interface ProductionOrderCost {
  estimated: { materialCost: number; laborCost: number; machineCost: number; overheadCost: number; total: number }
  actual: { materialCost: number; laborCost: number; machineCost: number; overheadCost: number; total: number } | null
  variance: number | null
}

export interface MaterialAvailability {
  bomId: string
  qty: number
  hasShortfall: boolean
  lines: { componentProductId: string; sku: string; name: string; required: number; available: number; shortfall: number }[]
}

export interface MrpRequirement {
  productId: string
  sku: string
  name: string
  required: number
  available: number
  shortfall: number
}

export function useBoms() {
  return useSuspenseQuery({ queryKey: ["boms"], queryFn: () => apiFetch<{ boms: BomListItem[] }>("/api/v1/boms") })
}

export function useBomsOptions() {
  return useQuery({ queryKey: ["boms", "options"], queryFn: () => apiFetch<{ boms: BomListItem[] }>("/api/v1/boms") })
}

export function useCreateBom() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: BomInput) => apiFetch("/api/v1/boms", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["boms"] }),
  })
}

export function useWorkCentersOptions() {
  return useQuery({ queryKey: ["work-centers", "options"], queryFn: () => apiFetch<{ workCenters: WorkCenter[] }>("/api/v1/work-centers") })
}

export function useWorkCenters() {
  return useSuspenseQuery({ queryKey: ["work-centers"], queryFn: () => apiFetch<{ workCenters: WorkCenter[] }>("/api/v1/work-centers") })
}

export function useCreateWorkCenter() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: WorkCenterInput) => apiFetch("/api/v1/work-centers", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["work-centers"] }),
  })
}

export function useRoutingsOptions() {
  return useQuery({ queryKey: ["routings", "options"], queryFn: () => apiFetch<{ routings: RoutingListItem[] }>("/api/v1/routings") })
}

export function useRoutings() {
  return useSuspenseQuery({ queryKey: ["routings"], queryFn: () => apiFetch<{ routings: RoutingListItem[] }>("/api/v1/routings") })
}

export function useCreateRouting() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: RoutingInput) => apiFetch("/api/v1/routings", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["routings"] }),
  })
}

export function useDeleteRouting() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/api/v1/routings/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["routings"] }),
  })
}

/** Live BOM-explosion preview for the "new production order" form — non-suspending, only fetches once bomId/warehouseId/qty are all set. */
export function useMaterialCheckPreview(bomId: string, warehouseId: string, qty: number) {
  return useQuery({
    queryKey: ["material-check", bomId, warehouseId, qty],
    queryFn: () => apiFetch<MaterialAvailability>(`/api/v1/manufacturing/material-check?bomId=${bomId}&warehouseId=${warehouseId}&qty=${qty}`),
    enabled: Boolean(bomId && warehouseId && qty > 0),
  })
}

export function useProductionOrders() {
  return useSuspenseQuery({
    queryKey: ["production-orders"],
    queryFn: () => apiFetch<{ productionOrders: ProductionOrderListItem[] }>("/api/v1/production-orders"),
  })
}

export function useProductionOrder(id: string) {
  return useSuspenseQuery({
    queryKey: ["production-orders", id],
    queryFn: () => apiFetch<ProductionOrderDetail>(`/api/v1/production-orders/${id}`),
  })
}

export function useMaterialAvailability(id: string) {
  return useSuspenseQuery({
    queryKey: ["production-orders", id, "availability"],
    queryFn: () => apiFetch<MaterialAvailability>(`/api/v1/production-orders/${id}/availability`),
  })
}

export function useMrp() {
  return useSuspenseQuery({ queryKey: ["mrp"], queryFn: () => apiFetch<{ requirements: MrpRequirement[] }>("/api/v1/mrp") })
}

export function useProductionOrderCost(id: string) {
  return useSuspenseQuery({
    queryKey: ["production-orders", id, "cost"],
    queryFn: () => apiFetch<ProductionOrderCost>(`/api/v1/production-orders/${id}/cost`),
  })
}

function invalidateOrder(queryClient: ReturnType<typeof useQueryClient>, id: string) {
  queryClient.invalidateQueries({ queryKey: ["production-orders"] })
  queryClient.invalidateQueries({ queryKey: ["production-orders", id] })
  queryClient.invalidateQueries({ queryKey: ["production-orders", id, "availability"] })
  queryClient.invalidateQueries({ queryKey: ["production-orders", id, "cost"] })
  queryClient.invalidateQueries({ queryKey: ["inventory-summary"] })
  queryClient.invalidateQueries({ queryKey: ["mrp"] })
}

export function useCreateProductionOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: ProductionOrderInput) =>
      apiFetch<{ id: string }>("/api/v1/production-orders", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["production-orders"] }),
  })
}

export function useReleaseProductionOrder(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch(`/api/v1/production-orders/${id}/release`, { method: "POST" }),
    onSuccess: () => invalidateOrder(queryClient, id),
  })
}

export function useIssueMaterials(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (detail?: IssueMaterialsInput) =>
      apiFetch(`/api/v1/production-orders/${id}/issue-materials`, { method: "POST", body: JSON.stringify(detail ?? {}) }),
    onSuccess: () => invalidateOrder(queryClient, id),
  })
}

export function useCompleteProductionOrder(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CompleteProductionOrderInput) =>
      apiFetch(`/api/v1/production-orders/${id}/complete`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => invalidateOrder(queryClient, id),
  })
}

export function useStartOperation(productionOrderId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (operationId: string) =>
      apiFetch(`/api/v1/production-orders/${productionOrderId}/operations/${operationId}/start`, { method: "POST" }),
    onSuccess: () => invalidateOrder(queryClient, productionOrderId),
  })
}

export function useCompleteOperation(productionOrderId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ operationId, data }: { operationId: string; data: CompleteOperationInput }) =>
      apiFetch(`/api/v1/production-orders/${productionOrderId}/operations/${operationId}/complete`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => invalidateOrder(queryClient, productionOrderId),
  })
}
