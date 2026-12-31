"use client"

import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { EquipmentInput, WorkOrderInput, SparePartUsageInput } from "@/lib/validations/maintenance"

export interface EquipmentListItem {
  id: string
  assetNumber: string | null
  name: string
  category: string | null
  manufacturer: string | null
  model: string | null
  serialNumber: string | null
  criticality: string
  workCenterId: string | null
  location: string | null
  status: string
  purchaseDate: string | null
  installationDate: string | null
  warrantyExpiry: string | null
  purchaseCost: string | null
  workCenter: { name: string } | null
  _count: { workOrders: number }
}

export interface EquipmentDetail extends EquipmentListItem {
  workOrders: {
    id: string
    workOrderNumber: string | null
    title: string | null
    type: string
    status: string
    priority: string
    scheduledAt: string | null
    completedAt: string | null
    technician: { name: string } | null
    partsUsed: { id: string; qtyUsed: string; product: { name: string; sku: string; cost: string | null } }[]
    laborEntries: { id: string; laborCost: string | null }[]
    vendorCost: string | null
    otherCost: string | null
  }[]
  downtimeLogs: { id: string; startedAt: string; endedAt: string | null; reason: string | null }[]
}

export interface WorkOrderListItem {
  id: string
  workOrderNumber: string | null
  title: string | null
  type: string
  status: string
  priority: string
  description: string | null
  scheduledAt: string | null
  scheduledCompletionAt: string | null
  completedAt: string | null
  createdAt: string
  equipment: { name: string; assetNumber: string | null }
  technician: { name: string } | null
  partsUsed: { id: string }[]
}

export interface WorkOrderDetail extends WorkOrderListItem {
  equipment: { id: string; name: string; assetNumber: string | null; location: string | null; status: string }
  technician: { id: string; name: string; email: string } | null
  resolutionNotes: string | null
  estimatedHours: number | null
  actualHours: number | null
  requestedAt: string | null
  startedAt: string | null
  recurrenceDays: number | null
  partsUsed: { id: string; qtyUsed: string; createdAt: string; product: { name: string; sku: string; cost: string | null } }[]
  tasks: { id: string; description: string; completed: boolean; notes: string | null; order: number }[]
  laborEntries: { id: string; startTime: string; endTime: string | null; hoursWorked: number | null; hourlyRate: string | null; laborCost: string | null; technician: { name: string } }[]
  vendor: { id: string; name: string } | null
  vendorCost: string | null
  otherCost: string | null
}

export interface Availability {
  periodDays: number
  downtimeHours: number
  availabilityPercent: number
}

export function useEquipmentList() {
  return useSuspenseQuery({ queryKey: ["equipment"], queryFn: () => apiFetch<{ equipment: EquipmentListItem[] }>("/api/v1/equipment") })
}

export function useEquipmentOptions() {
  return useQuery({ queryKey: ["equipment", "options"], queryFn: () => apiFetch<{ equipment: EquipmentListItem[] }>("/api/v1/equipment") })
}

export function useEquipmentDetail(id: string) {
  return useSuspenseQuery({ queryKey: ["equipment", id], queryFn: () => apiFetch<EquipmentDetail>(`/api/v1/equipment/${id}`) })
}

export function useEquipmentAvailability(id: string) {
  return useSuspenseQuery({
    queryKey: ["equipment", id, "availability"],
    queryFn: () => apiFetch<Availability>(`/api/v1/equipment/${id}/availability`),
  })
}

export function useCreateEquipment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: EquipmentInput) => apiFetch("/api/v1/equipment", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["equipment"] }),
  })
}

export function useUpdateEquipment(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: EquipmentInput) => apiFetch(`/api/v1/equipment/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["equipment"] })
      queryClient.invalidateQueries({ queryKey: ["equipment", id] })
    },
  })
}

export function useUpdateEquipmentStatus(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (status: string) => apiFetch(`/api/v1/equipment/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["equipment"] })
      queryClient.invalidateQueries({ queryKey: ["equipment", id] })
    },
  })
}

export interface WorkCenterOption {
  id: string
  name: string
}

export function useWorkCenterOptions() {
  return useQuery({ queryKey: ["work-centers"], queryFn: () => apiFetch<{ workCenters: WorkCenterOption[] }>("/api/v1/work-centers") })
}

export function useWorkOrders() {
  return useSuspenseQuery({ queryKey: ["work-orders"], queryFn: () => apiFetch<{ workOrders: WorkOrderListItem[] }>("/api/v1/work-orders") })
}

export function useWorkOrder(id: string) {
  return useSuspenseQuery({ queryKey: ["work-orders", id], queryFn: () => apiFetch<WorkOrderDetail>(`/api/v1/work-orders/${id}`) })
}

export function useCreateWorkOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: WorkOrderInput) => apiFetch("/api/v1/work-orders", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["work-orders"] })
      queryClient.invalidateQueries({ queryKey: ["equipment"] })
    },
  })
}

function invalidateWorkOrder(queryClient: ReturnType<typeof useQueryClient>, id: string) {
  queryClient.invalidateQueries({ queryKey: ["work-orders"] })
  queryClient.invalidateQueries({ queryKey: ["work-orders", id] })
  queryClient.invalidateQueries({ queryKey: ["equipment"] })
}

export function useWorkOrderStatus(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (status: string) => apiFetch(`/api/v1/work-orders/${id}/status`, { method: "POST", body: JSON.stringify({ status }) }),
    onSuccess: () => invalidateWorkOrder(queryClient, id),
  })
}

export function useCompleteWorkOrder(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data?: { resolutionNotes?: string; actualHours?: number }) =>
      apiFetch(`/api/v1/work-orders/${id}/complete`, { method: "POST", body: JSON.stringify(data ?? {}) }),
    onSuccess: () => invalidateWorkOrder(queryClient, id),
  })
}

export function useAddWorkOrderTask(workOrderId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (description: string) =>
      apiFetch(`/api/v1/work-orders/${workOrderId}/tasks`, { method: "POST", body: JSON.stringify({ description }) }),
    onSuccess: () => invalidateWorkOrder(queryClient, workOrderId),
  })
}

export function useUpdateWorkOrderTask(workOrderId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ taskId, completed }: { taskId: string; completed: boolean }) =>
      apiFetch(`/api/v1/work-orders/${workOrderId}/tasks/${taskId}`, { method: "PATCH", body: JSON.stringify({ completed }) }),
    onSuccess: () => invalidateWorkOrder(queryClient, workOrderId),
  })
}

export function useAddLaborEntry(workOrderId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { technicianId: string; startTime: string; endTime?: string; hourlyRate?: number }) =>
      apiFetch(`/api/v1/work-orders/${workOrderId}/labor`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => invalidateWorkOrder(queryClient, workOrderId),
  })
}

export function useAssignWorkOrderCosts(workOrderId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { vendorId: string | null; vendorCost?: number | null; otherCost?: number | null }) =>
      apiFetch(`/api/v1/work-orders/${workOrderId}/costs`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => invalidateWorkOrder(queryClient, workOrderId),
  })
}

export function useConsumeSparePart(workOrderId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: SparePartUsageInput) =>
      apiFetch(`/api/v1/work-orders/${workOrderId}/parts`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      invalidateWorkOrder(queryClient, workOrderId)
      queryClient.invalidateQueries({ queryKey: ["inventory-summary"] })
    },
  })
}

export function useStartDowntime() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { equipmentId: string; reason?: string }) =>
      apiFetch("/api/v1/downtime-logs", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["equipment"] }),
  })
}

export function useEndDowntime() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (logId: string) => apiFetch(`/api/v1/downtime-logs/${logId}/end`, { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["equipment"] }),
  })
}
