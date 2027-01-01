"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { MapPin, Plus, Trash2 } from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { StatusBadge } from "@/components/status-badge"
import { SITE_TYPES, LINK_CRITICALITY } from "@/lib/validations/network"
import { useSuppliersOptions } from "@/hooks/use-suppliers"
import {
  useAddSupplierLink,
  useAddSupplierSite,
  useDeleteSupplierLink,
  useDeleteSupplierSite,
  useSupplierLinks,
  useSupplierSites,
} from "@/hooks/use-supply-network"

const siteLabel = (v: string) => SITE_TYPES.find((t) => t.value === v)?.label ?? v
const err = (e: unknown) => toast.error(e instanceof Error ? e.message : "Something went wrong")

/** Supplier sites (factories, warehouses...) and the sub-suppliers behind this supplier. */
export function SupplierNetworkCard({ supplierId }: { supplierId: string }) {
  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle className="text-base">Supply chain map data</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-8 lg:grid-cols-2">
        <SitesSection supplierId={supplierId} />
        <SubTierSection supplierId={supplierId} />
      </CardContent>
    </Card>
  )
}

function SitesSection({ supplierId }: { supplierId: string }) {
  const { data } = useSupplierSites(supplierId)
  const add = useAddSupplierSite(supplierId)
  const remove = useDeleteSupplierSite(supplierId)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [type, setType] = useState<string>("FACTORY")
  const [address, setAddress] = useState("")
  const [city, setCity] = useState("")
  const [country, setCountry] = useState("")
  const [capacity, setCapacity] = useState("")

  async function save(e: React.FormEvent) {
    e.preventDefault()
    try {
      await add.mutateAsync({ name, type, address, city, country, capacity })
      toast.success("Site added and placed on the map")
      setName("")
      setAddress("")
      setCity("")
      setCapacity("")
      setOpen(false)
    } catch (e2) {
      err(e2)
    }
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink">Sites</h3>
        {!open && (
          <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
            <Plus className="size-4" /> Add site
          </Button>
        )}
      </div>
      <p className="text-xs text-ink-faint">Factories, warehouses, farms or mines where this supplier actually makes or holds your goods.</p>
      {open && (
        <form onSubmit={save} className="grid gap-3 rounded-xl border border-border p-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="site-name">Name</Label>
            <Input id="site-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Shenzhen plant 2" />
          </div>
          <div className="space-y-1.5">
            <Label>Type</Label>
            <Select value={type} onValueChange={(v) => v && setType(v)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SITE_TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="site-address">Street address</Label>
            <Input id="site-address" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="site-city">City</Label>
            <Input id="site-city" value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="site-country">Country</Label>
            <Input id="site-country" value={country} onChange={(e) => setCountry(e.target.value)} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="site-capacity">Capacity (optional)</Label>
            <Input id="site-capacity" value={capacity} onChange={(e) => setCapacity(e.target.value)} placeholder="e.g. 20,000 units / month" />
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" size="sm" disabled={add.isPending || !name || !country}>
              {add.isPending ? "Saving..." : "Save site"}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      {data?.sites.length === 0 && !open && <p className="text-sm text-ink-faint">No sites recorded yet.</p>}
      <ul className="divide-y divide-border text-sm">
        {data?.sites.map((s) => (
          <li key={s.id} className="flex items-start justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="font-medium text-ink">
                {s.name} <span className="font-normal text-ink-faint">· {siteLabel(s.type)}</span>
              </p>
              <p className="flex items-center gap-1 text-xs text-ink-muted">
                <MapPin className="size-3" />
                {[s.address, s.city, s.country].filter(Boolean).join(", ")}
                {s.locationPrecision && s.locationPrecision !== "address" && <span className="text-ink-faint">(approx., {s.locationPrecision} level)</span>}
              </p>
              {s.capacity && <p className="text-xs text-ink-faint">Capacity: {s.capacity}</p>}
            </div>
            <Button size="icon" variant="ghost" className="size-8" aria-label={`Remove ${s.name}`} onClick={() => remove.mutateAsync(s.id).catch(err)}>
              <Trash2 className="size-4" />
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}

const CRIT_TONE: Record<string, "danger" | "warning" | "faint"> = { HIGH: "danger", MEDIUM: "warning", LOW: "faint" }

function SubTierSection({ supplierId }: { supplierId: string }) {
  const { data } = useSupplierLinks(supplierId)
  const { data: suppliers } = useSuppliersOptions()
  const add = useAddSupplierLink(supplierId)
  const remove = useDeleteSupplierLink(supplierId)
  const [open, setOpen] = useState(false)
  const [subSupplierId, setSub] = useState("")
  const [material, setMaterial] = useState("")
  const [criticality, setCrit] = useState<(typeof LINK_CRITICALITY)[number]>("MEDIUM")

  async function save(e: React.FormEvent) {
    e.preventDefault()
    try {
      await add.mutateAsync({ subSupplierId, material, criticality })
      toast.success("Sub-supplier linked")
      setSub("")
      setMaterial("")
      setOpen(false)
    } catch (e2) {
      err(e2)
    }
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink">Sub-suppliers (next tier)</h3>
        {!open && (
          <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
            <Plus className="size-4" /> Link sub-supplier
          </Button>
        )}
      </div>
      <p className="text-xs text-ink-faint">
        Who supplies this supplier. Add them as suppliers first (status can stay &ldquo;Application&rdquo;), then link them here.
      </p>
      {open && (
        <form onSubmit={save} className="grid gap-3 rounded-xl border border-border p-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Sub-supplier</Label>
            <Select value={subSupplierId || "__none"} onValueChange={(v) => v && v !== "__none" && setSub(v)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none" disabled>
                  Select a supplier
                </SelectItem>
                {suppliers?.suppliers
                  .filter((s) => s.id !== supplierId)
                  .map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name} ({s.country})
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="link-material">Supplies (material / component)</Label>
            <Input id="link-material" value={material} onChange={(e) => setMaterial(e.target.value)} placeholder="e.g. Cold-rolled steel" />
          </div>
          <div className="space-y-1.5">
            <Label>Criticality</Label>
            <Select value={criticality} onValueChange={(v) => v && setCrit(v as typeof criticality)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="HIGH">High: no easy alternative</SelectItem>
                <SelectItem value="MEDIUM">Medium</SelectItem>
                <SelectItem value="LOW">Low</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" size="sm" disabled={add.isPending || !subSupplierId}>
              Link
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      {data?.subSuppliers.length === 0 && !open && <p className="text-sm text-ink-faint">No sub-suppliers mapped yet.</p>}
      <ul className="divide-y divide-border text-sm">
        {data?.subSuppliers.map((l) => (
          <li key={l.id} className="flex items-center justify-between gap-3 py-2">
            <div>
              <Link href={`/dashboard/suppliers/${l.subSupplier!.id}`} className="font-medium text-ink hover:text-brand">
                {l.subSupplier!.name}
              </Link>
              <span className="text-xs text-ink-faint"> · {l.subSupplier!.country}</span>
              {l.material && <p className="text-xs text-ink-muted">{l.material}</p>}
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge label={l.criticality.toLowerCase()} tone={CRIT_TONE[l.criticality] ?? "faint"} />
              <Button size="icon" variant="ghost" className="size-8" aria-label="Remove link" onClick={() => remove.mutateAsync(l.id).catch(err)}>
                <Trash2 className="size-4" />
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {!!data?.suppliesTo.length && (
        <div className="pt-2 text-xs text-ink-muted">
          Supplies:{" "}
          {data.suppliesTo.map((l, i) => (
            <span key={l.id}>
              {i > 0 && ", "}
              <Link href={`/dashboard/suppliers/${l.supplier!.id}`} className="hover:text-brand">
                {l.supplier!.name}
              </Link>
            </span>
          ))}
        </div>
      )}
    </section>
  )
}
