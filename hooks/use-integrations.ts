"use client"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { IntegrationSettingsInput } from "@/lib/validations/logistics"

export interface IntegrationSetting {
  id: string
  provider: string
  label: string | null
  apiEndpoint: string | null
  apiKey: string | null
  enabled: boolean
  notes: string | null
  updatedAt: string
}

export function useIntegrationSettings() {
  return useSuspenseQuery({
    queryKey: ["integration-settings"],
    queryFn: () => apiFetch<{ settings: IntegrationSetting[] }>("/api/v1/settings/integrations"),
  })
}

export function useSaveIntegrationSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: IntegrationSettingsInput) =>
      apiFetch("/api/v1/settings/integrations", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["integration-settings"] }),
  })
}
