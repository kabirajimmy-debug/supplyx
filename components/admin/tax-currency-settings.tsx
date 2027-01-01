"use client"

import { useState } from "react"
import { toast } from "sonner"
import { RefreshCw, Trash2 } from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { StatusBadge } from "@/components/status-badge"
import { Skeleton } from "@/components/ui/skeleton"
import { TAX_TYPES, CURRENCIES, formatDate } from "@/lib/commerce"
import {
  useDeleteTaxRate,
  useExchangeRates,
  useRefreshExchangeRates,
  useSaveExchangeRate,
  useSaveTaxRate,
  useTaxRates,
} from "@/hooks/use-commerce"

const TAX_TYPE_LABELS: Record<string, string> = {
  VAT: "VAT",
  GST: "GST",
  SALES_TAX: "Sales tax",
  EXCISE: "Excise",
  WITHHOLDING: "Withholding tax",
}

function errorMessage(e: unknown) {
  return e instanceof Error ? e.message : "Something went wrong"
}

export function TaxRatesPanel() {
  const { data, isLoading } = useTaxRates()
  const save = useSaveTaxRate()
  const remove = useDeleteTaxRate()
  const [name, setName] = useState("")
  const [type, setType] = useState<string>("VAT")
  const [rate, setRate] = useState("")
  const [country, setCountry] = useState("")

  async function add(e: React.FormEvent) {
    e.preventDefault()
    const ratePercent = Number(rate)
    if (!name.trim() || rate === "" || !Number.isFinite(ratePercent)) {
      toast.error("Enter a name and a rate")
      return
    }
    try {
      await save.mutateAsync({ name: name.trim(), type: type as (typeof TAX_TYPES)[number], ratePercent, country: country || undefined })
      setName("")
      setRate("")
      setCountry("")
      toast.success("Tax rate added")
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Tax rates</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs text-ink-faint">
          Offered on purchase orders, invoices and sales documents. Each document line keeps its own percentage, so changing or
          deleting a rate here never alters documents already issued.
        </p>
        <form onSubmit={add} className="grid gap-3 sm:grid-cols-[1.5fr_1fr_0.7fr_1fr_auto] sm:items-end">
          <div className="space-y-1.5">
            <Label htmlFor="tax-name">Name</Label>
            <Input id="tax-name" placeholder="VAT 18%" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Type</Label>
            <Select value={type} onValueChange={(v) => v && setType(v)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TAX_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {TAX_TYPE_LABELS[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tax-rate">Rate %</Label>
            <Input id="tax-rate" type="number" step="0.001" min="0" max="100" value={rate} onChange={(e) => setRate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tax-country">Country (optional)</Label>
            <Input id="tax-country" placeholder="Uganda" value={country} onChange={(e) => setCountry(e.target.value)} />
          </div>
          <Button type="submit" disabled={save.isPending}>
            Add
          </Button>
        </form>

        {isLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : !data?.taxRates.length ? (
          <p className="text-sm text-ink-faint">No tax rates yet. Add the VAT/GST and withholding rates you use.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  <th className="px-4 py-2">Name</th>
                  <th className="px-4 py-2">Type</th>
                  <th className="px-4 py-2 text-right">Rate</th>
                  <th className="px-4 py-2">Country</th>
                  <th className="px-4 py-2" />
                </tr>
              </thead>
              <tbody>
                {data.taxRates.map((t) => (
                  <tr key={t.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-2 text-ink">
                      {t.name} {t.isDefault && <StatusBadge label="Default" tone="info" className="ml-1" />}
                    </td>
                    <td className="px-4 py-2 text-ink-muted">{TAX_TYPE_LABELS[t.type] ?? t.type}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-ink-muted">{Number(t.ratePercent)}%</td>
                    <td className="px-4 py-2 text-ink-muted">{t.country ?? "—"}</td>
                    <td className="px-4 py-2 text-right">
                      {!t.isDefault && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            save
                              .mutateAsync({ id: t.id, name: t.name, type: t.type as (typeof TAX_TYPES)[number], ratePercent: Number(t.ratePercent), country: t.country ?? undefined, isDefault: true })
                              .catch((e) => toast.error(errorMessage(e)))
                          }
                        >
                          Make default
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Delete ${t.name}`}
                        onClick={() => remove.mutateAsync(t.id).then(() => toast.success("Deleted"), (e) => toast.error(errorMessage(e)))}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export function ExchangeRatesPanel() {
  const { data, isLoading } = useExchangeRates()
  const save = useSaveExchangeRate()
  const refresh = useRefreshExchangeRates()
  const [currency, setCurrency] = useState("")
  const [rate, setRate] = useState("")
  const [rateDate, setRateDate] = useState(() => new Date().toISOString().slice(0, 10))
  const base = data?.baseCurrency ?? "…"

  async function add(e: React.FormEvent) {
    e.preventDefault()
    const value = Number(rate)
    if (!currency || !(value > 0)) {
      toast.error("Choose a currency and enter a rate above zero")
      return
    }
    try {
      await save.mutateAsync({ currency, rate: value, rateDate })
      setRate("")
      toast.success(`Rate saved for ${currency}`)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  async function pull() {
    try {
      const r = await refresh.mutateAsync()
      toast.success(`Updated ${r.saved} rates (ECB, ${r.date})`)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle className="text-base">Exchange rates into {base}</CardTitle>
        <Button size="sm" variant="outline" onClick={pull} disabled={refresh.isPending}>
          <RefreshCw className={`size-4 ${refresh.isPending ? "animate-spin" : ""}`} /> Update from ECB
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs text-ink-faint">
          European Central Bank reference rates are pulled automatically every day for about 30 major currencies. Enter any other
          currency (for example UGX, KES, NGN) manually. Documents keep the rate of their own date.
        </p>
        <form onSubmit={add} className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
          <div className="space-y-1.5">
            <Label>Currency</Label>
            <Select value={currency || "__none"} onValueChange={(v) => v && v !== "__none" && setCurrency(v)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none" disabled>
                  Select
                </SelectItem>
                {CURRENCIES.filter((c) => c !== data?.baseCurrency).map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fx-rate">1 {currency || "unit"} = ? {base}</Label>
            <Input id="fx-rate" type="number" step="any" min="0" value={rate} onChange={(e) => setRate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fx-date">Date</Label>
            <Input id="fx-date" type="date" value={rateDate} onChange={(e) => setRateDate(e.target.value)} />
          </div>
          <Button type="submit" disabled={save.isPending}>
            Save rate
          </Button>
        </form>

        {isLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : !data?.rates.length ? (
          <p className="text-sm text-ink-faint">No rates stored yet. Click “Update from ECB” or enter one manually.</p>
        ) : (
          <div className="max-h-96 overflow-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-card">
                <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  <th className="px-4 py-2">Currency</th>
                  <th className="px-4 py-2 text-right">1 unit in {base}</th>
                  <th className="px-4 py-2 text-right">1 {base} in currency</th>
                  <th className="px-4 py-2">Date</th>
                  <th className="px-4 py-2">Source</th>
                </tr>
              </thead>
              <tbody>
                {data.rates.map((r) => (
                  <tr key={r.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-2 font-medium text-ink">{r.currency}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-ink-muted">{r.rate.toPrecision(6)}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-ink-muted">{(1 / r.rate).toPrecision(6)}</td>
                    <td className="px-4 py-2 text-ink-muted">{formatDate(r.rateDate)}</td>
                    <td className="px-4 py-2 text-ink-muted">{r.source === "ECB" ? "ECB" : "Manual"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
