"use client"

import { useWarehouse } from "@/hooks/use-warehouses"
import { WarehouseForm } from "@/components/warehouses/warehouse-form"

export function WarehouseEditForm({ id }: { id: string }) {
  const { data: warehouse } = useWarehouse(id)
  return <WarehouseForm warehouse={warehouse} />
}
