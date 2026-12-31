"use client"

import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useConsumeSparePart } from "@/hooks/use-maintenance"
import { useProductsOptions } from "@/hooks/use-products"
import { useWarehousesOptions } from "@/hooks/use-warehouses"

export function SparePartForm({ workOrderId }: { workOrderId: string }) {
  const { data: productsData } = useProductsOptions()
  const { data: warehousesData } = useWarehousesOptions()
  const consumeMutation = useConsumeSparePart(workOrderId)

  const [productId, setProductId] = useState("")
  const [warehouseId, setWarehouseId] = useState("")
  const [qty, setQty] = useState("")

  async function handleSubmit() {
    const qtyNum = Number(qty)
    if (!productId || !warehouseId || !qty || qtyNum <= 0) {
      toast.error("Fill in product, warehouse, and a positive qty")
      return
    }
    try {
      await consumeMutation.mutateAsync({ productId, warehouseId, qty: qtyNum })
      toast.success("Spare part consumed — inventory decremented")
      setQty("")
    } catch {
      toast.error("Couldn't consume part")
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={productId || undefined} onValueChange={(v) => v && setProductId(v)}>
        <SelectTrigger className="w-40">
          <SelectValue placeholder="Part" />
        </SelectTrigger>
        <SelectContent>
          {productsData?.products.map((p) => (
            <SelectItem key={p.id} value={p.id}>
              {p.sku}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={warehouseId || undefined} onValueChange={(v) => v && setWarehouseId(v)}>
        <SelectTrigger className="w-40">
          <SelectValue placeholder="Warehouse" />
        </SelectTrigger>
        <SelectContent>
          {warehousesData?.warehouses.map((w) => (
            <SelectItem key={w.id} value={w.id}>
              {w.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Input type="number" placeholder="Qty" value={qty} onChange={(e) => setQty(e.target.value)} className="w-24" />
      <Button type="button" size="sm" variant="outline" onClick={handleSubmit} disabled={consumeMutation.isPending}>
        Consume
      </Button>
    </div>
  )
}
