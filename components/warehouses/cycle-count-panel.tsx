"use client"

import { useRef, useState } from "react"
import { toast } from "sonner"
import { ClipboardCheck } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { BarcodeScanner } from "@/components/barcode-scanner"
import { useCreateStockCount, useCompleteStockCount, type StockCountListItem } from "@/hooks/use-stock-counts"

export function CycleCountPanel({ warehouseId }: { warehouseId: string }) {
  const createMutation = useCreateStockCount()
  const [activeCount, setActiveCount] = useState<StockCountListItem | null>(null)
  const [counted, setCounted] = useState<Record<string, string>>({})
  const rowRefs = useRef<Record<string, HTMLInputElement | null>>({})

  const completeMutation = useCompleteStockCount(activeCount?.id ?? "")

  async function handleStart() {
    try {
      const count = (await createMutation.mutateAsync(warehouseId)) as StockCountListItem
      setActiveCount(count)
      setCounted({})
      toast.success(`Cycle count started — ${count.lines.length} product(s) with stock to verify`)
    } catch {
      toast.error("Couldn't start cycle count")
    }
  }

  function handleScan(value: string) {
    const line = activeCount?.lines.find((l) => l.product.sku.toLowerCase() === value.toLowerCase())
    if (line) {
      rowRefs.current[line.id]?.focus()
      toast.success(`Found ${line.product.sku} — enter the counted qty`)
    } else {
      toast.error(`No line found for "${value}" in this count`)
    }
  }

  async function handleComplete() {
    if (!activeCount) return
    const payload = activeCount.lines
      .filter((l) => counted[l.id] !== undefined && counted[l.id] !== "")
      .map((l) => ({ productId: l.productId, countedQty: Number(counted[l.id]) }))

    try {
      await completeMutation.mutateAsync(payload)
      toast.success("Cycle count completed — variances posted to inventory")
      setActiveCount(null)
      setCounted({})
    } catch {
      toast.error("Couldn't complete cycle count")
    }
  }

  if (!activeCount) {
    return (
      <Button variant="outline" size="sm" onClick={handleStart} disabled={createMutation.isPending}>
        <ClipboardCheck className="size-4" /> Start cycle count
      </Button>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Cycle count in progress</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <BarcodeScanner onScan={handleScan} />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <th className="px-2 py-2">SKU</th>
                <th className="px-2 py-2">Product</th>
                <th className="px-2 py-2">System qty</th>
                <th className="px-2 py-2">Counted qty</th>
              </tr>
            </thead>
            <tbody>
              {activeCount.lines.map((line) => (
                <tr key={line.id} className="border-b border-border last:border-0">
                  <td className="px-2 py-2 text-ink">{line.product.sku}</td>
                  <td className="px-2 py-2 text-ink-muted">{line.product.name}</td>
                  <td className="px-2 py-2 tabular-nums text-ink-muted">{line.systemQty}</td>
                  <td className="px-2 py-2">
                    <Input
                      ref={(el) => {
                        rowRefs.current[line.id] = el
                      }}
                      type="number"
                      className="w-24"
                      value={counted[line.id] ?? ""}
                      onChange={(e) => setCounted((prev) => ({ ...prev, [line.id]: e.target.value }))}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => setActiveCount(null)}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleComplete} disabled={completeMutation.isPending}>
            {completeMutation.isPending ? "Completing..." : "Complete count"}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
