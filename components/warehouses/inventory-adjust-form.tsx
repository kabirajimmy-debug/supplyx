"use client"

import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useAdjustInventory } from "@/hooks/use-warehouses"
import { useWarehousesOptions } from "@/hooks/use-warehouses"
import { useProductsOptions } from "@/hooks/use-products"

const TYPES = [
  { value: "RECEIPT", label: "Receive inventory" },
  { value: "ADJUSTMENT", label: "Manual adjustment" },
  { value: "DAMAGE", label: "Damaged stock (write-off)" },
  { value: "RETURN", label: "Return (add back)" },
] as const

export function InventoryAdjustForm({ onDone }: { onDone?: () => void }) {
  const { data: warehousesData } = useWarehousesOptions()
  const { data: productsData } = useProductsOptions()
  const adjustMutation = useAdjustInventory()

  const [warehouseId, setWarehouseId] = useState("")
  const [productId, setProductId] = useState("")
  const [type, setType] = useState<(typeof TYPES)[number]["value"]>("ADJUSTMENT")
  const [qty, setQty] = useState("")

  async function handleSubmit() {
    const qtyNum = Number(qty)
    if (!warehouseId || !productId || !qty || Number.isNaN(qtyNum) || qtyNum === 0) {
      toast.error("Fill in warehouse, product, and a non-zero quantity")
      return
    }
    // Damage always decreases stock; receipt always increases; return/adjustment sign follows what the user types.
    const signedQty = type === "DAMAGE" ? -Math.abs(qtyNum) : type === "RECEIPT" ? Math.abs(qtyNum) : qtyNum
    try {
      await adjustMutation.mutateAsync({ warehouseId, productId, type, qty: signedQty })
      toast.success("Inventory adjusted")
      setQty("")
      onDone?.()
    } catch {
      toast.error("Couldn't adjust inventory")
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
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">Adjustment type</label>
        <Select value={type} onValueChange={(v) => v && setType(v as (typeof TYPES)[number]["value"])}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TYPES.map((t) => (
              <SelectItem key={t.value} value={t.value}>
                {t.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">Quantity</label>
        <Input type="number" placeholder="Qty" value={qty} onChange={(e) => setQty(e.target.value)} />
      </div>
      <Button type="button" onClick={handleSubmit} disabled={adjustMutation.isPending} className="w-full">
        Post adjustment
      </Button>
    </div>
  )
}
