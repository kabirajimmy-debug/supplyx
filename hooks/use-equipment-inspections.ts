"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { EquipmentInspectionInput } from "@/lib/validations/equipment-inspections"

export interface EquipmentInspectionListItem {
  id: string
  condition: string
  notes: string | null
  createdAt: string
  generatedWorkOrderId: string | null
  equipment: { name: string; assetNumber: string | null }
  inspectedBy: { name: string }
}

export function useEquipmentInspections(equipmentId?: string) {
  return useSuspenseQuery({
    queryKey: ["equipment-inspections", equipmentId ?? "all"],
    queryFn: () =>
      apiFetch<{ inspections: EquipmentInspectionListItem[] }>(
        equipmentId ? `/api/v1/equipment-inspections?equipmentId=${equipmentId}` : "/api/v1/equipment-inspections"
      ),
  })
}

export interface EquipmentInspectionResult extends EquipmentInspectionListItem {
  equipmentId: string
}

export function useCreateEquipmentInspection() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: EquipmentInspectionInput) =>
      apiFetch<EquipmentInspectionResult>("/api/v1/equipment-inspections", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["equipment-inspections"], exact: false })
      queryClient.invalidateQueries({ queryKey: ["equipment"] })
      queryClient.invalidateQueries({ queryKey: ["work-orders"] })
    },
  })
}
