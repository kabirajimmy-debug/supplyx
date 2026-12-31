"use client"

import { useQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"

export function useProductCategories() {
  return useQuery({
    queryKey: ["product-categories"],
    queryFn: () => apiFetch<{ categories: { id: string; name: string }[] }>("/api/v1/product-categories"),
  })
}
