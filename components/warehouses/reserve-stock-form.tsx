"use client"

import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useReserveStock } from "@/hooks/use-inventory"
import { useWarehousesOptions } from "@/hooks/use-warehouses"
import { useProductsOptions } from "@/hooks/use-products"

export function ReserveStockForm({ onDone }: { onDone?: () => void }) {
  const { data: warehousesData } = useWarehousesOptions()
  const { data: productsData } = useProductsOptions()
  const reserveMutation = useReserveStock()

  const [warehouseId, setWarehouseId] = useState("")
  const [productId, setProductId] = useState("")
  const [qty, setQty] = useState("")
  const [reason, setReason] = useState("")

  async function handleSubmit() {
    const qtyNum = Number(qty)
    if (!warehouseId || !productId || !qty || qtyNum <= 0) {
      toast.error("Fill in warehouse, product, and a positive quantity")
      return
    }
    try {
      await reserveMutation.mutateAsync({ warehouseId, productId, qty: qtyNum, reason: reason || undefined })
      toast.success("Stock reserved")
      setQty("")
      setReason("")
      onDone?.()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't reserve stock")
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">Warehouse</label>
        <Select value={warehouseId || "__none"} onValueChange={(v) => setWarehouseId(!v || v === "__none" ? "" : v)}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none" disabled>
              Select a warehouse
            </SelectItem>
            {warehousesData?.warehouses.map((w) => (
              <SelectItem key={w.id} value={w.id}>
                {w.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">Product</label>
        <Select value={productId || "__none"} onValueChange={(v) => setProductId(!v || v === "__none" ? "" : v)}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none" disabled>
              Select a product
            </SelectItem>
            {productsData?.products.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.sku} — {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">Quantity to reserve</label>
        <Input type="number" placeholder="Qty" value={qty} onChange={(e) => setQty(e.target.value)} />
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">Reason</label>
        <Input placeholder="e.g. customer order, production run" value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
      <Button type="button" onClick={handleSubmit} disabled={reserveMutation.isPending} className="w-full">
        Reserve stock
      </Button>
    </div>
  )
}
