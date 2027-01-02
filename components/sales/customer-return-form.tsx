"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { useSalesOrder } from "@/hooks/use-sales"
import { useWarehouseOptions } from "@/hooks/use-deliveries"
import { useCreateCustomerReturn } from "@/hooks/use-returns"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 4 })
const selectClass = "h-9 w-full rounded-md border border-border bg-background px-2 text-sm"

export function CustomerReturnForm({ orderId }: { orderId: string }) {
  const router = useRouter()
  const { data: order } = useSalesOrder(orderId)
  const { data: wh } = useWarehouseOptions()
  const create = useCreateCustomerReturn(orderId)
  const lines = order.lines.filter((l) => Number(l.deliveredQty ?? 0) - Number(l.returnedQty ?? 0) > 0)
  const [warehouseId, setWarehouseId] = useState(order.shipFromWarehouseId ?? "")
  const [reason, setReason] = useState("")
  const [notes, setNotes] = useState("")
  const [qty, setQty] = useState<Record<string, string>>({})
  const [condition, setCondition] = useState<Record<string, "RESALEABLE" | "DAMAGED">>({})
  const [lot, setLot] = useState<Record<string, string>>({})

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    try {
      const r = await create.mutateAsync({
        warehouseId: warehouseId || null,
        reason,
        notes,
        lines: lines.map((l) => ({ salesOrderLineId: l.id, qty: Number(qty[l.id] || 0), condition: condition[l.id] ?? "RESALEABLE", lotNumber: lot[l.id] || null })),
      })
      toast.success(`Return ${r.returnNumber} created. Receive it when the goods arrive`)
      router.push(`/dashboard/sales/returns/${r.id}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't create the return")
    }
  }

  if (lines.length === 0) return <p className="text-sm text-ink-muted">Nothing on {order.orderNumber} has been delivered yet, so there is nothing to return.</p>

  return (
    <form onSubmit={submit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Goods coming back: {order.orderNumber} · {order.customer.name}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ret-wh">Return to warehouse</Label>
              <select id="ret-wh" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className={selectClass}>
                <option value="">Default warehouse</option>
                {(wh?.warehouses ?? []).map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ret-reason">Reason</Label>
              <Input id="ret-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Wrong item, damaged in transit, not needed..." required />
            </div>
          </div>
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="py-1">Item</th>
                <th className="py-1 text-right">Delivered</th>
                <th className="w-28 py-1 text-right">Return qty</th>
                <th className="w-44 py-1 pl-3">Condition</th>
                <th className="w-32 py-1 pl-3">Lot</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => {
                const max = Number(l.deliveredQty ?? 0) - Number(l.returnedQty ?? 0)
                return (
                  <tr key={l.id} className="border-t border-border/60">
                    <td className="py-2 text-ink">{l.description}</td>
                    <td className="py-2 text-right text-ink-muted">
                      {fmt(max)} {l.uom ?? ""}
                    </td>
                    <td className="py-2 text-right">
                      <Input aria-label={`Quantity of ${l.description} to return`} type="number" min="0" max={max} step="any" value={qty[l.id] ?? ""} onChange={(e) => setQty((s) => ({ ...s, [l.id]: e.target.value }))} placeholder="0" className="ml-auto w-24 text-right" />
                    </td>
                    <td className="py-2 pl-3">
                      <select aria-label="Condition" value={condition[l.id] ?? "RESALEABLE"} onChange={(e) => setCondition((s) => ({ ...s, [l.id]: e.target.value as "RESALEABLE" | "DAMAGED" }))} className={selectClass}>
                        <option value="RESALEABLE">Resaleable (restock)</option>
                        <option value="DAMAGED">Damaged (hold)</option>
                      </select>
                    </td>
                    <td className="py-2 pl-3">
                      <Input aria-label="Lot" value={lot[l.id] ?? ""} onChange={(e) => setLot((s) => ({ ...s, [l.id]: e.target.value }))} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <div className="space-y-1.5">
            <Label htmlFor="ret-notes">Notes</Label>
            <Textarea id="ret-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </CardContent>
      </Card>
      <div className="flex gap-2">
        <Button type="submit" disabled={create.isPending || !Object.values(qty).some((v) => Number(v) > 0)}>
          {create.isPending ? "Saving..." : "Create return"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
