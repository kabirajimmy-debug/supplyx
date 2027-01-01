"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Plus, Star, Trash2 } from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { StatusBadge } from "@/components/status-badge"
import { CURRENCIES, formatMoney } from "@/lib/commerce"
import { useSuppliersOptions } from "@/hooks/use-suppliers"
import { useAddProductSource, useDeleteProductSource, useProductSources, useSupplierSites } from "@/hooks/use-supply-network"

const err = (e: unknown) => toast.error(e instanceof Error ? e.message : "Something went wrong")
const optNum = (v: string) => (v === "" ? undefined : Number(v))

/** Where this product comes from — every approved source, its site, price and lead time. */
export function ProductSourcesCard({ productId }: { productId: string }) {
  const { data } = useProductSources(productId)
  const { data: suppliers } = useSuppliersOptions()
  const add = useAddProductSource(productId)
  const remove = useDeleteProductSource(productId)
  const [open, setOpen] = useState(false)
  const [supplierId, setSupplierId] = useState("")
  const { data: sitesData } = useSupplierSites(supplierId)
  const [siteId, setSiteId] = useState("")
  const [unitPrice, setUnitPrice] = useState("")
  const [currency, setCurrency] = useState("USD")
  const [leadTimeDays, setLead] = useState("")
  const [moq, setMoq] = useState("")
  const [sharePercent, setShare] = useState("")
  const [countryOfOrigin, setOrigin] = useState("")
  const [supplierSku, setSku] = useState("")
  const [isPreferred, setPreferred] = useState(false)

  const sources = data?.sources ?? []
  const single = sources.length === 1

  async function save(e: React.FormEvent) {
    e.preventDefault()
    try {
      await add.mutateAsync({
        supplierId,
        siteId: siteId || undefined,
        unitPrice: optNum(unitPrice),
        currency,
        leadTimeDays: optNum(leadTimeDays),
        moq: optNum(moq),
        sharePercent: optNum(sharePercent),
        countryOfOrigin,
        supplierSku,
        isPreferred,
      })
      toast.success("Source added")
      setOpen(false)
      setSupplierId("")
      setSiteId("")
      setUnitPrice("")
      setLead("")
      setMoq("")
      setShare("")
      setOrigin("")
      setSku("")
      setPreferred(false)
    } catch (e2) {
      err(e2)
    }
  }

  return (
    <Card className="lg:col-span-2">
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle className="text-base">Sourcing</CardTitle>
        {!open && (
          <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
            <Plus className="size-4" /> Add source
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {single && (
          <p className="rounded-lg border border-amber/40 bg-amber-tint px-3 py-2 text-xs text-ink">
            Single source: this product depends on one supplier. Adding an alternative reduces supply risk.
          </p>
        )}
        {open && (
          <form onSubmit={save} className="grid gap-3 rounded-xl border border-border p-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Supplier</Label>
              <Select value={supplierId || "__none"} onValueChange={(v) => v && v !== "__none" && (setSupplierId(v), setSiteId(""))}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none" disabled>
                    Select a supplier
                  </SelectItem>
                  {suppliers?.suppliers.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name} ({s.country})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Made / shipped from site</Label>
              <Select value={siteId || "__none"} onValueChange={(v) => setSiteId(v && v !== "__none" ? v : "")}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">{supplierId && !sitesData?.sites.length ? "No sites recorded" : "Not specified"}</SelectItem>
                  {sitesData?.sites.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name} ({[s.city, s.country].filter(Boolean).join(", ")})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="src-price">Unit price</Label>
              <Input id="src-price" type="number" step="any" min="0" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Currency</Label>
              <Select value={currency} onValueChange={(v) => v && setCurrency(v)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="src-lead">Lead time (days)</Label>
              <Input id="src-lead" type="number" min="0" value={leadTimeDays} onChange={(e) => setLead(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="src-moq">MOQ</Label>
              <Input id="src-moq" type="number" min="0" value={moq} onChange={(e) => setMoq(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="src-share">Share of volume %</Label>
              <Input id="src-share" type="number" min="0" max="100" value={sharePercent} onChange={(e) => setShare(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="src-origin">Country of origin</Label>
              <Input id="src-origin" value={countryOfOrigin} onChange={(e) => setOrigin(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="src-sku">Supplier&apos;s part number</Label>
              <Input id="src-sku" value={supplierSku} onChange={(e) => setSku(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 self-end pb-2 text-sm text-ink">
              <Checkbox checked={isPreferred} onCheckedChange={(v) => setPreferred(!!v)} /> Preferred source
            </label>
            <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
              <Button type="submit" size="sm" disabled={add.isPending || !supplierId}>
                Save source
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
            </div>
          </form>
        )}
        {sources.length === 0 && !open ? (
          <p className="text-sm text-ink-faint">No sources recorded. Add the suppliers (and their sites) this product comes from.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  <th className="px-3 py-2">Supplier</th>
                  <th className="px-3 py-2">Site</th>
                  <th className="px-3 py-2">Origin</th>
                  <th className="px-3 py-2 text-right">Price</th>
                  <th className="px-3 py-2 text-right">Lead time</th>
                  <th className="px-3 py-2 text-right">Share</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {sources.map((s) => (
                  <tr key={s.id} className="border-b border-border last:border-0">
                    <td className="px-3 py-2">
                      <Link href={`/dashboard/suppliers/${s.supplier.id}`} className="font-medium text-ink hover:text-brand">
                        {s.supplier.name}
                      </Link>
                      {s.isPreferred && <Star className="ml-1 inline size-3.5 fill-amber text-amber" aria-label="Preferred" />}
                      {s.supplier.riskScore >= 70 && <StatusBadge label="High risk" tone="danger" className="ml-2" />}
                      {s.supplierSku && <span className="block text-xs text-ink-faint">Part {s.supplierSku}</span>}
                    </td>
                    <td className="px-3 py-2 text-ink-muted">{s.site ? `${s.site.name} (${[s.site.city, s.site.country].filter(Boolean).join(", ")})` : "—"}</td>
                    <td className="px-3 py-2 text-ink-muted">{s.countryOfOrigin ?? s.site?.country ?? s.supplier.country}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-ink">{s.unitPrice ? formatMoney(s.unitPrice, s.currency) : "—"}</td>
                    <td className="px-3 py-2 text-right text-ink-muted">{s.leadTimeDays !== null ? `${s.leadTimeDays} d` : "—"}</td>
                    <td className="px-3 py-2 text-right text-ink-muted">{s.sharePercent ? `${Number(s.sharePercent)}%` : "—"}</td>
                    <td className="px-3 py-2 text-right">
                      <Button size="icon" variant="ghost" className="size-8" aria-label="Remove source" onClick={() => remove.mutateAsync(s.id).catch(err)}>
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
