"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { usePurchaseOrder } from "@/hooks/use-purchase-orders"
import { useWarehouseOptions } from "@/hooks/use-deliveries"
import { useCreateSupplierReturn } from "@/hooks/use-returns"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 4 })
const selectClass = "h-9 w-full rounded-md border border-border bg-background px-2 text-sm"

export function SupplierReturnForm({ poId }: { poId: string }) {
  const router = useRouter()
  const { data: po } = usePurchaseOrder(poId)
  const { data: wh } = useWarehouseOptions()
  const create = useCreateSupplierReturn(poId)
  const lines = po.lines.filter((l) => Number(l.receivedQty) > 0)
  const rejectedByLine = new Map<string, number>()
  for (const r of po.goodsReceipts) for (const l of r.lines) rejectedByLine.set(l.poLineId, (rejectedByLine.get(l.poLineId) ?? 0) + Number(l.qtyRejected ?? 0))
  const lastWarehouse = po.goodsReceipts.find((r) => r.warehouseId)?.warehouseId ?? ""
  const [warehouseId, setWarehouseId] = useState(lastWarehouse)
  const [reason, setReason] = useState("")
  const [notes, setNotes] = useState("")
  const [qty, setQty] = useState<Record<string, string>>(() => Object.fromEntries(lines.map((l) => [l.id, rejectedByLine.get(l.id) ? String(rejectedByLine.get(l.id)) : ""])))
  const [from, setFrom] = useState<Record<string, "REJECTED" | "AVAILABLE">>(() => Object.fromEntries(lines.map((l) => [l.id, rejectedByLine.get(l.id) ? "REJECTED" : "AVAILABLE"])))
  const [lot, setLot] = useState<Record<string, string>>({})

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    try {
      const r = await create.mutateAsync({
        warehouseId,
        reason,
        notes,
        lines: lines.map((l) => ({ poLineId: l.id, qty: Number(qty[l.id] || 0), fromStatus: from[l.id] ?? "AVAILABLE", lotNumber: lot[l.id] || null })),
      })
      toast.success(`Return ${r.returnNumber} created. Ship it to take the goods out of stock`)
      router.push(`/dashboard/procurement/returns/${r.id}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't create the return")
    }
  }

  if (lines.length === 0) return <p className="text-sm text-ink-muted">Nothing has been received on {po.poNumber} yet.</p>

  return (
    <form onSubmit={submit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Goods going back: {po.poNumber} · {po.supplier.name}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="rtv-wh">From warehouse</Label>
              <select id="rtv-wh" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className={selectClass} required>
                <option value="">Choose...</option>
                {(wh?.warehouses ?? []).map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rtv-reason">Reason</Label>
              <Input id="rtv-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Failed inspection, wrong item, excess..." required />
            </div>
          </div>
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="py-1">Item</th>
                <th className="py-1 text-right">Received</th>
                <th className="w-28 py-1 text-right">Return qty</th>
                <th className="w-44 py-1 pl-3">Take from</th>
                <th className="w-32 py-1 pl-3">Lot</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.id} className="border-t border-border/60">
                  <td className="py-2 text-ink">
                    {l.description}
                    {!!rejectedByLine.get(l.id) && <span className="ml-1 text-xs text-destructive">{rejectedByLine.get(l.id)} rejected at inspection</span>}
                  </td>
                  <td className="py-2 text-right text-ink-muted">
                    {fmt(Number(l.receivedQty))} {l.uom ?? ""}
                  </td>
                  <td className="py-2 text-right">
                    <Input aria-label={`Quantity of ${l.description} to return`} type="number" min="0" step="any" value={qty[l.id] ?? ""} onChange={(e) => setQty((s) => ({ ...s, [l.id]: e.target.value }))} placeholder="0" className="ml-auto w-24 text-right" />
                  </td>
                  <td className="py-2 pl-3">
                    <select aria-label="Take from" value={from[l.id] ?? "AVAILABLE"} onChange={(e) => setFrom((s) => ({ ...s, [l.id]: e.target.value as "REJECTED" | "AVAILABLE" }))} className={selectClass}>
                      <option value="REJECTED">Rejected stock</option>
                      <option value="AVAILABLE">Available stock</option>
                    </select>
                  </td>
                  <td className="py-2 pl-3">
                    <Input aria-label="Lot" value={lot[l.id] ?? ""} onChange={(e) => setLot((s) => ({ ...s, [l.id]: e.target.value }))} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="space-y-1.5">
            <Label htmlFor="rtv-notes">Notes</Label>
            <Textarea id="rtv-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </CardContent>
      </Card>
      <div className="flex gap-2">
        <Button type="submit" disabled={create.isPending || !warehouseId || !Object.values(qty).some((v) => Number(v) > 0)}>
          {create.isPending ? "Saving..." : "Create return"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
