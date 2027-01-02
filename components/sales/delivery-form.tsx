"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { useSalesOrder } from "@/hooks/use-sales"
import { useCreateDelivery, useWarehouseOptions } from "@/hooks/use-deliveries"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 4 })

export function DeliveryForm({ orderId }: { orderId: string }) {
  const router = useRouter()
  const { data: order } = useSalesOrder(orderId)
  const { data: wh } = useWarehouseOptions()
  const create = useCreateDelivery(orderId)
  const openLines = order.lines.filter((l) => Number(l.qty) - Number(l.deliveredQty ?? 0) > 0)

  const [warehouseId, setWarehouseId] = useState(order.shipFromWarehouseId ?? "")
  const [qty, setQty] = useState<Record<string, string>>(() => Object.fromEntries(openLines.map((l) => [l.id, String(Number(l.qty) - Number(l.deliveredQty ?? 0))])))
  const [lot, setLot] = useState<Record<string, string>>({})
  const [expiry, setExpiry] = useState<Record<string, string>>({})
  const [f, setF] = useState({ deliveryAddress: order.shippingAddress ?? "", carrierName: "", vehicleNumber: "", driverName: "", driverPhone: "", trackingNumber: "", notes: "" })
  const field = (k: keyof typeof f) => ({ value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value })) })

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    try {
      const note = await create.mutateAsync({
        warehouseId: warehouseId || undefined,
        ...f,
        lines: openLines.map((l) => ({ salesOrderLineId: l.id, qty: Number(qty[l.id] || 0), lotNumber: lot[l.id] || undefined, expiryDate: expiry[l.id] || undefined })),
      })
      toast.success(`Delivery note ${note.deliveryNumber} created; stock issued`)
      router.push(`/dashboard/sales/deliveries/${note.id}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't create the delivery note")
    }
  }

  if (openLines.length === 0) return <p className="text-sm text-ink-muted">Everything on {order.orderNumber} has been delivered.</p>

  return (
    <form onSubmit={submit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            What is leaving the warehouse: {order.orderNumber} · {order.customer.name}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="max-w-sm space-y-1.5">
            <Label htmlFor="wh">Dispatch from warehouse</Label>
            <select id="wh" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm">
              <option value="">{order.shipFromWarehouse ? order.shipFromWarehouse.name : "Default warehouse"}</option>
              {wh?.warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  <th className="px-2 py-2">Item</th>
                  <th className="px-2 py-2 text-right">Left to deliver</th>
                  <th className="px-2 py-2">Deliver now</th>
                  <th className="px-2 py-2">Batch / lot</th>
                  <th className="px-2 py-2">Expiry</th>
                </tr>
              </thead>
              <tbody>
                {openLines.map((l) => {
                  const remaining = Number(l.qty) - Number(l.deliveredQty ?? 0)
                  return (
                    <tr key={l.id} className="border-b border-border last:border-0">
                      <td className="px-2 py-2 text-ink">
                        {l.description}
                        {l.product?.sku && <span className="block text-xs text-ink-faint">SKU {l.product.sku}</span>}
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums">
                        {fmt(remaining)} {l.uom ?? ""}
                      </td>
                      <td className="px-2 py-2">
                        <Input type="number" step="any" min="0" max={remaining} className="w-28" value={qty[l.id] ?? ""} onChange={(e) => setQty((s) => ({ ...s, [l.id]: e.target.value }))} aria-label={`Quantity for ${l.description}`} />
                      </td>
                      <td className="px-2 py-2">
                        <Input className="w-32" value={lot[l.id] ?? ""} onChange={(e) => setLot((s) => ({ ...s, [l.id]: e.target.value }))} aria-label="Batch or lot" />
                      </td>
                      <td className="px-2 py-2">
                        <Input type="date" className="w-40" value={expiry[l.id] ?? ""} onChange={(e) => setExpiry((s) => ({ ...s, [l.id]: e.target.value }))} aria-label="Expiry date" />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-ink-faint">Set a quantity to 0 to leave that line for a later delivery. Stock is issued from the warehouse as soon as you save.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Transport</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
            <Label htmlFor="addr">Delivery address</Label>
            <Input id="addr" {...field("deliveryAddress")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="carrier">Carrier / transporter</Label>
            <Input id="carrier" {...field("carrierName")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="vehicle">Vehicle number</Label>
            <Input id="vehicle" {...field("vehicleNumber")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="track">Tracking / waybill no.</Label>
            <Input id="track" {...field("trackingNumber")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="driver">Driver name</Label>
            <Input id="driver" {...field("driverName")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">Driver phone</Label>
            <Input id="phone" {...field("driverPhone")} />
          </div>
          <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
            <Label htmlFor="notes">Notes (printed on the delivery note)</Label>
            <Textarea id="notes" rows={2} {...field("notes")} />
          </div>
        </CardContent>
      </Card>

      <div className="flex gap-2">
        <Button type="submit" disabled={create.isPending}>
          {create.isPending ? "Saving..." : "Create delivery note & issue stock"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
