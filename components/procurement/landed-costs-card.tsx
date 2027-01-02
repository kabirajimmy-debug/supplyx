"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Plus } from "lucide-react"

import { useAddLandedCost, useLandedCosts, type LandedCostSuggestion } from "@/hooks/use-costing"
import { LANDED_COST_METHODS } from "@/lib/validations/costing"
import { formatDate, formatMoney } from "@/lib/commerce"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"

const selectClass = "h-9 w-full rounded-md border border-border bg-background px-2 text-sm"

/**
 * Freight, duty and other costs of bringing a PO's goods in, spread over the
 * received lines so the stock carries its true cost.
 */
export function LandedCostsCard({ poId, poCurrency, hasReceipts }: { poId: string; poCurrency: string; hasReceipts: boolean }) {
  const { data, isLoading } = useLandedCosts(poId)
  const add = useAddLandedCost(poId)
  const [open, setOpen] = useState(false)
  const [description, setDescription] = useState("")
  const [amount, setAmount] = useState("")
  const [currency, setCurrency] = useState(poCurrency)
  const [rate, setRate] = useState("")
  const [method, setMethod] = useState<"VALUE" | "QUANTITY" | "WEIGHT">("VALUE")
  const [source, setSource] = useState<LandedCostSuggestion | null>(null)

  function applySuggestion(s: LandedCostSuggestion) {
    setSource(s)
    setDescription(s.description)
    setAmount(String(s.amount))
    setCurrency(s.currency)
    setOpen(true)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    try {
      const res = await add.mutateAsync({
        description,
        amount: Number(amount),
        currency: currency.toUpperCase(),
        exchangeRate: rate ? Number(rate) : null,
        method,
        shipmentId: source?.shipmentId || null,
        freightCostIds: source?.freightCostId ? [source.freightCostId] : [],
      })
      toast.success(`Allocated ${formatMoney(res.baseAmount, data?.baseCurrency ?? currency)} to the received goods`)
      setOpen(false)
      setSource(null)
      setDescription("")
      setAmount("")
      setRate("")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't allocate the cost")
    }
  }

  const base = data?.baseCurrency ?? poCurrency
  const total = (data?.landedCosts ?? []).reduce((s, l) => s + Number(l.baseAmount), 0)

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="text-base">Landed costs</CardTitle>
        {hasReceipts && !open && (
          <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
            <Plus className="size-4" /> Add cost
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : (
          <>
            {!hasReceipts && <p className="text-ink-muted">Receive the goods first. Freight, duty, insurance and clearing costs are then spread over the received lines and added to their stock cost.</p>}
            {hasReceipts && data && data.suggestions.length > 0 && (
              <div className="rounded-md border border-dashed border-border p-3">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Not yet allocated</p>
                <ul className="space-y-1.5">
                  {data.suggestions.map((s, i) => (
                    <li key={s.freightCostId || `s${i}`} className="flex items-center justify-between gap-3">
                      <span className="text-ink">
                        {s.description} · {formatMoney(s.amount, s.currency)}
                      </span>
                      <Button size="sm" variant="ghost" onClick={() => applySuggestion(s)}>
                        Allocate
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {open && (
              <form onSubmit={submit} className="grid gap-3 rounded-md bg-muted/50 p-3 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="lc-desc">Description</Label>
                  <Input id="lc-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Sea freight, import duty, clearing agent..." required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lc-amount">Amount</Label>
                  <Input id="lc-amount" type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lc-cur">Currency</Label>
                  <Input id="lc-cur" value={currency} maxLength={3} onChange={(e) => setCurrency(e.target.value.toUpperCase())} required />
                </div>
                {currency.toUpperCase() !== base && (
                  <div className="space-y-1.5">
                    <Label htmlFor="lc-rate">
                      Rate (1 {currency.toUpperCase() || "?"} in {base})
                    </Label>
                    <Input id="lc-rate" type="number" step="any" min="0" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="Leave blank to use the stored rate" />
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="lc-method">Spread</Label>
                  <select id="lc-method" value={method} onChange={(e) => setMethod(e.target.value as typeof method)} className={selectClass}>
                    {LANDED_COST_METHODS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label} — {m.hint}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-2 sm:col-span-2">
                  <Button type="submit" size="sm" disabled={add.isPending}>
                    {add.isPending ? "Allocating..." : "Allocate"}
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => { setOpen(false); setSource(null) }}>
                    Cancel
                  </Button>
                </div>
              </form>
            )}

            {data && data.landedCosts.length > 0 ? (
              <div className="space-y-3">
                {data.landedCosts.map((l) => (
                  <div key={l.id} className="rounded-md border border-border p-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-medium text-ink">{l.description}</p>
                      <p className="text-ink">
                        {formatMoney(l.amount, l.currency)}
                        {l.currency !== base && <span className="text-ink-muted"> = {formatMoney(l.baseAmount, base)}</span>}
                      </p>
                    </div>
                    <p className="text-xs text-ink-faint">
                      {LANDED_COST_METHODS.find((m) => m.value === l.method)?.label ?? l.method} · {formatDate(l.createdAt)} · {l.createdBy.name}
                      {Number(l.expensedAmount) > 0 && ` · ${formatMoney(l.expensedAmount, base)} charged to cost of sales (goods already issued)`}
                    </p>
                    <ul className="mt-2 space-y-0.5 text-xs">
                      {l.allocations.map((a) => (
                        <li key={a.poLineId} className="flex justify-between gap-3 text-ink-muted">
                          <span>{a.description}</span>
                          <span>{formatMoney(a.amount, base)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                <p className="text-right font-medium text-ink">Total landed costs: {formatMoney(total, base)}</p>
              </div>
            ) : (
              hasReceipts && !open && <p className="text-ink-muted">No landed costs allocated yet.</p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
