"use client"

import { useState } from "react"
import Link from "next/link"
import { Download } from "lucide-react"

import { useStockValuation } from "@/hooks/use-costing"
import { useWarehouseOptions } from "@/hooks/use-deliveries"
import { formatMoney } from "@/lib/commerce"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"

const qtyFmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 4 })

export function StockValuationReport() {
  const [warehouseId, setWarehouseId] = useState("")
  const { data } = useStockValuation(warehouseId)
  const { data: warehouses } = useWarehouseOptions()

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="val-wh" className="text-sm text-ink-muted">
            Warehouse
          </label>
          <select id="val-wh" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="h-9 rounded-md border border-border bg-background px-2 text-sm">
            <option value="">All warehouses</option>
            {(warehouses?.warehouses ?? []).map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </div>
        <Button size="sm" variant="outline" render={<a href={`/api/v1/inventory/valuation?format=csv${warehouseId ? `&warehouseId=${warehouseId}` : ""}`} />} nativeButton={false}>
          <Download className="size-4" /> CSV
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-ink-muted">Stock value</p>
            <p className="text-2xl font-bold text-ink">{formatMoney(data.totalValue, data.currency)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-ink-muted">Products in stock</p>
            <p className="text-2xl font-bold text-ink">{data.rows.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-ink-muted">Without a cost</p>
            <p className={`text-2xl font-bold ${data.uncosted > 0 ? "text-amber" : "text-ink"}`}>{data.uncosted}</p>
            {data.uncosted > 0 && <p className="text-xs text-ink-faint">Valued at zero until received on a PO or given a cost</p>}
          </CardContent>
        </Card>
      </div>

      {!warehouseId && data.warehouses.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">By warehouse</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1 text-sm">
              {data.warehouses.map((w) => (
                <li key={w.warehouseId} className="flex justify-between">
                  <span className="text-ink">{w.name}</span>
                  <span className="font-medium text-ink">{formatMoney(w.value, data.currency)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="px-4 py-2">Product</th>
                <th className="px-4 py-2 text-right">On hand</th>
                <th className="px-4 py-2 text-right">Unit cost</th>
                <th className="px-4 py-2">Basis</th>
                <th className="px-4 py-2 text-right">Value</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-ink-muted">
                    No stock on hand.
                  </td>
                </tr>
              )}
              {data.rows.map((r) => (
                <tr key={r.productId} className="border-b border-border last:border-0">
                  <td className="px-4 py-2">
                    <Link href={`/dashboard/products/${r.productId}`} className="font-medium text-ink hover:text-brand">
                      {r.name}
                    </Link>
                    <p className="text-xs text-ink-faint">
                      {r.sku}
                      {r.category && ` · ${r.category}`}
                    </p>
                  </td>
                  <td className={`px-4 py-2 text-right ${r.qty < 0 ? "text-destructive" : "text-ink"}`}>
                    {qtyFmt(r.qty)} {r.uom}
                  </td>
                  <td className="px-4 py-2 text-right text-ink">{r.unitCost != null ? formatMoney(r.unitCost, data.currency) : "—"}</td>
                  <td className="px-4 py-2">
                    {r.costSource === "AVERAGE" ? (
                      <StatusBadge label="Moving average" tone="success" />
                    ) : r.costSource === "STANDARD" ? (
                      <StatusBadge label="Standard cost" tone="info" />
                    ) : (
                      <StatusBadge label="No cost" tone="warning" />
                    )}
                  </td>
                  <td className="px-4 py-2 text-right font-medium text-ink">{formatMoney(r.value, data.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
      <p className="text-xs text-ink-faint">
        Costs are in {data.currency}. Each purchase receipt re-averages the product&apos;s cost at the PO price; landed costs (freight, duty, clearing) added on a PO raise it further. Deliveries and
        issues are costed at the average, which is your cost of goods sold.
      </p>
    </div>
  )
}
