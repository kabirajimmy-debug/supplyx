"use client"

import { useSupplier } from "@/hooks/use-suppliers"
import { SupplierForm } from "@/components/suppliers/supplier-form"

export function SupplierEditForm({ id }: { id: string }) {
  const { data: supplier } = useSupplier(id)
  return <SupplierForm supplier={supplier} />
}
