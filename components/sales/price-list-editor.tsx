"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Plus, Trash2 } from "lucide-react"

import { useDeletePriceList, useSavePriceList, type PriceListDetail } from "@/hooks/use-price-lists"
import { useProductsOptions } from "@/hooks/use-products"
import { useCustomersOptions } from "@/hooks/use-sales"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

type Row = { productId: string; minQty: string; unitPrice: string; discountPercent: string }
const selectClass = "h-9 w-full rounded-md border border-border bg-background px-2 text-sm"

export function PriceListEditor({ list, defaultCurrency }: { list?: PriceListDetail; defaultCurrency?: string }) {
  const router = useRouter()
  const save = useSavePriceList(list?.id)
  const remove = useDeletePriceList(list?.id ?? "")
  const { data: products } = useProductsOptions()
  const { data: customers } = useCustomersOptions()
  const [name, setName] = useState(list?.name ?? "")
  const [currency, setCurrency] = useState(list?.currency ?? defaultCurrency ?? "USD")
  const [active, setActive] = useState(list?.active ?? true)
  const [validFrom, setValidFrom] = useState(list?.validFrom?.slice(0, 10) ?? "")
  const [validTo, setValidTo] = useState(list?.validTo?.slice(0, 10) ?? "")
  const [notes, setNotes] = useState(list?.notes ?? "")
  const [rows, setRows] = useState<Row[]>(
    list?.items.map((i) => ({ productId: i.productId, minQty: String(Number(i.minQty)), unitPrice: String(Number(i.unitPrice)), discountPercent: i.discountPercent != null ? String(Number(i.discountPercent)) : "" })) ?? [
      { productId: "", minQty: "1", unitPrice: "", discountPercent: "" },
    ]
  )
  const [customerIds, setCustomerIds] = useState<string[]>(list?.customers.map((c) => c.id) ?? [])
  const productById = new Map((products?.products ?? []).map((p) => [p.id, p]))
  const set = (i: number, patch: Partial<Row>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    try {
      const res = await save.mutateAsync({
        name,
        currency,
        active,
        validFrom: validFrom || null,
        validTo: validTo || null,
        notes,
        items: rows.filter((r) => r.productId && r.unitPrice !== "").map((r) => ({ productId: r.productId, minQty: Number(r.minQty) || 1, unitPrice: Number(r.unitPrice), discountPercent: r.discountPercent ? Number(r.discountPercent) : null })),
        customerIds,
      })
      toast.success("Price list saved")
      if (!list) router.push(`/dashboard/sales/price-lists/${res.id}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save")
    }
  }

  async function doDelete() {
    if (!list || !window.confirm(`Delete ${list.name}? Its customers go back to standard prices.`)) return
    try {
      await remove.mutateAsync()
      toast.success("Price list deleted")
      router.push("/dashboard/sales/price-lists")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't delete")
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <Card>
        <CardContent className="grid gap-4 pt-6 sm:grid-cols-4">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="pl-name">Name</Label>
            <Input id="pl-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Wholesale 2027, Key accounts..." required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pl-cur">Currency</Label>
            <Input id="pl-cur" maxLength={3} value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} required />
          </div>
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-ink">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Active
          </label>
          <div className="space-y-1.5">
            <Label htmlFor="pl-from">Valid from</Label>
            <Input id="pl-from" type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pl-to">Valid to</Label>
            <Input id="pl-to" type="date" value={validTo} onChange={(e) => setValidTo(e.target.value)} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="pl-notes">Notes</Label>
            <Textarea id="pl-notes" rows={1} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Prices</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-xs text-ink-muted">Add a product more than once with a higher minimum quantity for volume breaks. Orders and invoices in {currency} for these customers pick these prices automatically.</p>
          {rows.map((r, i) => {
            const p = productById.get(r.productId)
            return (
              <div key={i} className="grid items-center gap-2 sm:grid-cols-[1fr_7rem_8rem_7rem_2rem]">
                <select aria-label="Product" value={r.productId} onChange={(e) => set(i, { productId: e.target.value })} className={selectClass}>
                  <option value="">Product...</option>
                  {(products?.products ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} · {p.name}
                    </option>
                  ))}
                </select>
                <Input aria-label="Minimum quantity" type="number" min="0" step="any" value={r.minQty} onChange={(e) => set(i, { minQty: e.target.value })} placeholder="Min qty" />
                <Input aria-label="Price" type="number" min="0" step="any" value={r.unitPrice} onChange={(e) => set(i, { unitPrice: e.target.value })} placeholder={p?.sellingPrice ? `std ${Number(p.sellingPrice)}` : "Price"} />
                <Input aria-label="Discount percent" type="number" min="0" max="100" step="any" value={r.discountPercent} onChange={(e) => set(i, { discountPercent: e.target.value })} placeholder="Disc %" />
                <Button type="button" size="icon" variant="ghost" aria-label="Remove" onClick={() => setRows((x) => x.filter((_, j) => j !== i))}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
            )
          })}
          <Button type="button" size="sm" variant="ghost" onClick={() => setRows((x) => [...x, { productId: "", minQty: "1", unitPrice: "", discountPercent: "" }])}>
            <Plus className="size-4" /> Add price
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Customers on this price list</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid max-h-72 gap-1 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
            {(customers?.customers ?? []).map((c) => (
              <label key={c.id} className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={customerIds.includes(c.id)} onChange={(e) => setCustomerIds((ids) => (e.target.checked ? [...ids, c.id] : ids.filter((x) => x !== c.id)))} />
                {c.name}
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-faint">A customer can be on one price list; ticking them here moves them from any other.</p>
        </CardContent>
      </Card>

      <div className="flex gap-2">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Saving..." : "Save price list"}
        </Button>
        {list && (
          <Button type="button" variant="outline" onClick={doDelete} disabled={remove.isPending}>
            Delete
          </Button>
        )}
      </div>
    </form>
  )
}

