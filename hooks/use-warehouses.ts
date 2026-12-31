"use client"

import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { WarehouseInput, InventoryAdjustmentInput, InventoryTransferInput } from "@/lib/validations/warehouse"

export interface WarehouseContact {
  id: string
  name: string
  title: string | null
  email: string | null
  phone: string | null
  isPrimary: boolean
  isEmergency: boolean
}

export interface WarehouseListItem {
  id: string
  name: string
  warehouseCode: string | null
  type: string | null
  description: string | null
  status: string

  address: string | null
  addressLine2: string | null
  country: string | null
  stateProvince: string | null
  city: string | null
  postalCode: string | null
  latitude: number | null
  longitude: number | null
  timezone: string | null

  totalCapacity: number | null
  capacityUnit: string | null
  floorAreaSqm: number | null
  maxWeightCapacityTonnes: number | null
  loadingDocks: number | null
  storageLocations: number | null
  storageCapabilities: string[]

  is24x7: boolean
  operatingHoursNote: string | null
  receivingHours: string | null
  dispatchHours: string | null
  appointmentRequired: boolean

  transportAccess: string[]
  vehicleAccess: string[]
  loadingEquipment: string[]

  isBonded: boolean
  isCustomsControlled: boolean
  isFreeTradeZone: boolean
  customsRegistrationNumber: string | null
  bondLicenseNumber: string | null
  nearestPort: string | null
  nearestAirport: string | null
  nearestBorderCrossing: string | null

  certifications: string[]
  securityFeatures: string[]

  allowNegativeInventory: boolean
  enableBinLocations: boolean
  enableBatchTracking: boolean
  enableSerialTracking: boolean
  enableExpiryTracking: boolean
  enableCycleCounting: boolean
  defaultReorderMethod: string

  zones: { id: string; name: string; type: string; bins: { id: string; code: string }[] }[]
  contacts: WarehouseContact[]
}

export interface WarehouseDetail extends WarehouseListItem {
  stock: { product: { id: string; sku: string; name: string; uom: string }; qty: number }[]
}

export function useWarehouses() {
  return useSuspenseQuery({
    queryKey: ["warehouses"],
    queryFn: () => apiFetch<{ warehouses: WarehouseListItem[] }>("/api/v1/warehouses"),
  })
}

/** Non-suspending — for populating a <select> without blocking the whole page. */
export function useWarehousesOptions() {
  return useQuery({
    queryKey: ["warehouses", "options"],
    queryFn: () => apiFetch<{ warehouses: WarehouseListItem[] }>("/api/v1/warehouses"),
  })
}

export function useWarehouse(id: string) {
  return useSuspenseQuery({
    queryKey: ["warehouses", id],
    queryFn: () => apiFetch<WarehouseDetail>(`/api/v1/warehouses/${id}`),
  })
}

export function useCreateWarehouse() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: WarehouseInput) => apiFetch<{ id: string }>("/api/v1/warehouses", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["warehouses"] }),
  })
}

export function useUpdateWarehouse(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: Partial<WarehouseInput>) => apiFetch(`/api/v1/warehouses/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warehouses"] })
      queryClient.invalidateQueries({ queryKey: ["warehouses", id] })
    },
  })
}

export function useAdjustInventory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: InventoryAdjustmentInput) => apiFetch("/api/v1/inventory/adjust", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warehouses"] })
      queryClient.invalidateQueries({ queryKey: ["inventory-summary"] })
    },
  })
}

export function useTransferInventory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: InventoryTransferInput) => apiFetch("/api/v1/inventory/transfer", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warehouses"] })
      queryClient.invalidateQueries({ queryKey: ["inventory-summary"] })
    },
  })
}
