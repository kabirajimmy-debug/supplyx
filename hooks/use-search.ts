"use client"

import { useQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export interface SearchResult {
  type: string
  id: string
  label: string
  sublabel: string
  href: string
}

export function useGlobalSearch(query: string) {
  return useQuery({
    queryKey: ["search", query],
    queryFn: () => apiFetch<{ results: SearchResult[] }>(`/api/v1/search?q=${encodeURIComponent(query)}`),
    enabled: query.trim().length >= 2,
  })
}
