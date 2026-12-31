"use client"

import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useTransferInventory, useWarehousesOptions } from "@/hooks/use-warehouses"
import { useProductsOptions } from "@/hooks/use-products"

export function InventoryTransferForm({ onDone }: { onDone?: () => void }) {
  const { data: warehousesData } = useWarehousesOptions()
  const { data: productsData } = useProductsOptions()
  const transferMutation = useTransferInventory()

  const [productId, setProductId] = useState("")
  const [fromWarehouseId, setFromWarehouseId] = useState("")
  const [toWarehouseId, setToWarehouseId] = useState("")
  const [qty, setQty] = useState("")

  async function handleSubmit() {
    const qtyNum = Number(qty)
    if (!productId || !fromWarehouseId || !toWarehouseId || !qty || qtyNum <= 0) {
      toast.error("Fill in product, both warehouses, and a positive quantity")
      return
    }
    try {
      await transferMutation.mutateAsync({ productId, fromWarehouseId, toWarehouseId, qty: qtyNum })
      toast.success("Transfer recorded")
      setQty("")
      onDone?.()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't transfer")
    }
  }

  return (
    <div className="space-y-3">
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
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">From warehouse</label>
        <Select value={fromWarehouseId || "__none"} onValueChange={(v) => setFromWarehouseId(!v || v === "__none" ? "" : v)}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none" disabled>
              Select source warehouse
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
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">To warehouse</label>
        <Select value={toWarehouseId || "__none"} onValueChange={(v) => setToWarehouseId(!v || v === "__none" ? "" : v)}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none" disabled>
              Select destination warehouse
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
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">Quantity</label>
        <Input type="number" placeholder="Qty" value={qty} onChange={(e) => setQty(e.target.value)} />
      </div>
      <Button type="button" onClick={handleSubmit} disabled={transferMutation.isPending} className="w-full">
        Transfer
      </Button>
    </div>
  )
}
