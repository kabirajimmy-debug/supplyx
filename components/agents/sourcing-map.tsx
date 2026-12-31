"use client"

import { useCallback, useMemo, useState } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { ExternalLink, Globe, Mail, MapPin, Phone, Radar, Search, ShieldCheck, ShieldX, UserPlus } from "lucide-react"

import { useConvertIntel, useDiscoverSuppliers, useSetIntelVerification, useSupplierIntel, useWorkforce, type IntelType, type IntelVerification, type SupplierIntelRecord } from "@/hooks/use-agents"
import { VERIFICATION_TONES, formatDateTime } from "@/components/agents/agent-ui"
import { NewAssignmentDialog } from "@/components/agents/new-assignment-dialog"
import { INTEL_COLORS } from "@/components/agents/intel-colors"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"

const SourcingMapCanvas = dynamic(() => import("@/components/agents/sourcing-map-canvas"), { ssr: false, loading: () => <Skeleton className="h-full w-full" /> })

const TYPE_LABELS: Record<IntelType, string> = {
  MANUFACTURER: "Manufacturer",
  DISTRIBUTOR: "Distributor",
  WHOLESALER: "Wholesaler",
  SERVICE_PROVIDER: "Service provider",
  UNKNOWN: "Type not stated",
}

const PRECISION_LABELS = { address: "Geocoded from the stated address", city: "City-level (approximate)", country: "Country-level only (approximate)" } as const

function Fact({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <p className="text-xs text-ink-faint">{label}</p>
      <p className={value ? "text-sm text-ink" : "text-sm italic text-ink-faint"}>{value ?? "Not stated by sources"}</p>
    </div>
  )
}

function SupplierProfile({ record, canManage }: { record: SupplierIntelRecord; canManage: boolean }) {
  const setVerification = useSetIntelVerification()
  const convert = useConvertIntel()
  const v = VERIFICATION_TONES[record.verificationStatus]

  async function verify(status: IntelVerification) {
    try {
      await setVerification.mutateAsync({ id: record.id, verificationStatus: status })
      toast.success(status === "VERIFIED" ? "Marked as verified by your team" : status === "REJECTED" ? "Ruled out" : "Reset to unverified")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't update")
    }
  }

  return (
    <div className="space-y-5 overflow-y-auto px-4 pb-6">
      <div className="flex flex-wrap gap-2">
        <StatusBadge label={v.label} tone={v.tone} />
        <StatusBadge label={TYPE_LABELS[record.supplierType]} tone="info" />
        {record.convertedSupplierId && <StatusBadge label="In your suppliers" tone="special" />}
      </div>

      {record.missingInformation.length > 0 && (
        <Card className="border-warning/30 bg-warning-tint/40">
          <CardContent className="space-y-1 p-3 text-xs text-warning">
            <p className="font-semibold">Missing or unconfirmed information</p>
            <ul className="list-disc pl-4">
              {record.missingInformation.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <div className="space-y-2 text-sm">
        <p className="flex items-start gap-2 text-ink">
          <MapPin className="mt-0.5 size-4 shrink-0 text-ink-faint" />
          <span>
            {[record.address, record.city, record.country].filter(Boolean).join(", ")}
            <span className="block text-xs text-ink-faint">{PRECISION_LABELS[record.locationPrecision]}</span>
          </span>
        </p>
        {record.website && (
          <a href={record.website} target="_blank" rel="noreferrer noopener" className="flex items-center gap-2 text-brand hover:underline">
            <Globe className="size-4" /> {record.website}
          </a>
        )}
        {record.email && (
          <p className="flex items-center gap-2 text-ink">
            <Mail className="size-4 text-ink-faint" /> {record.email}
          </p>
        )}
        {record.phone && (
          <p className="flex items-center gap-2 text-ink">
            <Phone className="size-4 text-ink-faint" /> {record.phone}
          </p>
        )}
      </div>

      <div className="space-y-1">
        <p className="text-xs text-ink-faint">Products / materials</p>
        <div className="flex flex-wrap gap-1.5">
          {record.productCategories.length ? (
            record.productCategories.map((p) => (
              <span key={p} className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-ink-muted">
                {p}
              </span>
            ))
          ) : (
            <span className="text-sm italic text-ink-faint">Not stated</span>
          )}
        </div>
      </div>

      <Fact label="Capabilities" value={record.capabilities} />
      <Fact label="Certifications (as claimed by sources — not verified certificates)" value={record.certifications.length ? record.certifications.join(", ") : null} />
      <div className="grid grid-cols-2 gap-3">
        <Fact label="Indicative price" value={record.indicativePrice} />
        <Fact label="Minimum order quantity" value={record.moq} />
        <Fact label="Lead time" value={record.leadTime} />
        <Fact label="Production capacity" value={record.productionCapacity} />
      </div>
      {record.riskNotes && <Fact label="Risk notes (agent's assessment)" value={record.riskNotes} />}

      <div className="space-y-1">
        <p className="text-xs text-ink-faint">Sources ({record.sourceUrls.length})</p>
        {record.sourceUrls.map((u) => (
          <a key={u} href={u} target="_blank" rel="noreferrer noopener" className="flex items-center gap-1 break-all text-xs text-brand hover:underline">
            <ExternalLink className="size-3 shrink-0" /> {u}
          </a>
        ))}
      </div>

      <p className="text-xs text-ink-faint">
        Investigated {formatDateTime(record.investigatedAt)}
        {record.assignment && (
          <>
            {" · "}
            <Link href={`/dashboard/agents/assignments/${record.assignment.id}`} className="text-brand hover:underline">
              {record.assignment.title}
            </Link>
          </>
        )}
        {record.verifiedBy && ` · ${record.verificationStatus === "VERIFIED" ? "Verified" : "Ruled out"} by ${record.verifiedBy.name} ${formatDateTime(record.verifiedAt)}`}
      </p>

      <Card>
        <CardContent className="p-3 text-xs text-ink-muted">
          Freight and landed-cost estimates need a freight-rate source, which isn&apos;t connected yet — ask the Logistics Agent to compare against your own recorded freight costs instead.
        </CardContent>
      </Card>

      {canManage && (
        <div className="flex flex-wrap gap-2 border-t border-border pt-4">
          {record.verificationStatus !== "VERIFIED" && (
            <Button size="sm" variant="outline" disabled={setVerification.isPending} onClick={() => verify("VERIFIED")}>
              <ShieldCheck className="size-4" /> Mark verified
            </Button>
          )}
          {record.verificationStatus !== "REJECTED" && (
            <Button size="sm" variant="outline" disabled={setVerification.isPending} onClick={() => verify("REJECTED")}>
              <ShieldX className="size-4" /> Rule out
            </Button>
          )}
          {record.verificationStatus !== "UNVERIFIED" && (
            <Button size="sm" variant="ghost" disabled={setVerification.isPending} onClick={() => verify("UNVERIFIED")}>
              Reset
            </Button>
          )}
          {record.convertedSupplierId ? (
            <Button size="sm" variant="ghost" render={<Link href={`/dashboard/suppliers/${record.convertedSupplierId}`} />} nativeButton={false}>
              Open supplier record
            </Button>
          ) : (
            <Button
              size="sm"
              disabled={convert.isPending}
              onClick={async () => {
                try {
                  await convert.mutateAsync(record.id)
                  toast.success("Added to your suppliers at Application status")
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Couldn't add supplier")
                }
              }}
            >
              <UserPlus className="size-4" /> Add to my suppliers
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

/** Finds suppliers straight from map data (Google Maps / OpenStreetMap) — no AI assignment, results land on the map in seconds. */
function MapDataSearch({ provider }: { provider: "google" | "geoapify" | null | undefined }) {
  const discover = useDiscoverSuppliers()
  const [query, setQuery] = useState("")
  const [country, setCountry] = useState("")
  const [city, setCity] = useState("")

  if (provider === null) {
    return (
      <Card className="border-warning/30 bg-warning-tint/40">
        <CardContent className="px-4 text-sm text-warning">Map-data supplier search needs GOOGLE_MAPS_API_KEY or NEXT_PUBLIC_GEOAPIFY_API_KEY on the server.</CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardContent className="space-y-2 px-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Radar className="size-4 text-violet" /> Find new suppliers from map data
          </h3>
          <p className="text-xs text-ink-faint">
            Source: {provider === "google" ? "Google Maps" : provider === "geoapify" ? "OpenStreetMap listings" : "…"} · no AI run, results in seconds
          </p>
        </div>
        <form
          className="flex flex-col gap-2 md:flex-row"
          onSubmit={async (e) => {
            e.preventDefault()
            try {
              const r = await discover.mutateAsync({ query: query.trim(), country: country.trim(), city: city.trim() || undefined })
              if (r.found === 0) toast.info(`No listings found on ${r.providerLabel} for that search — try a broader keyword or a specific city.`)
              else
                toast.success(
                  `${r.found} listing${r.found === 1 ? "" : "s"} from ${r.providerLabel}: ${r.created} added to the map${r.alreadyKnown ? `, ${r.alreadyKnown} already known` : ""}` +
                    (r.keywordMatched < r.found ? ` — ${r.found - r.keywordMatched} don't mention your keyword, check them before relying on them` : "")
                )
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Search failed")
            }
          }}
        >
          <Input className="md:flex-[2]" required minLength={2} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Product or industry, e.g. steel pipes, packaging, electric motors" />
          <Input className="md:flex-1" required minLength={2} value={country} onChange={(e) => setCountry(e.target.value)} placeholder="Country" />
          <Input className="md:flex-1" value={city} onChange={(e) => setCity(e.target.value)} placeholder="City (optional)" />
          <Button type="submit" disabled={discover.isPending}>
            <Radar className="size-4" /> {discover.isPending ? "Searching…" : "Search map data"}
          </Button>
        </form>
        {provider === "geoapify" && (
          <p className="text-xs text-ink-faint">OpenStreetMap lists factories and companies by area; a city gives the best results. Add a Google Maps key for keyword-accurate product search.</p>
        )}
      </CardContent>
    </Card>
  )
}

export function SourcingMap() {
  const params = useSearchParams()
  const [q, setQ] = useState("")
  const [query, setQuery] = useState("")
  const [country, setCountry] = useState("all")
  const [type, setType] = useState<IntelType | "all">("all")
  const [verification, setVerification] = useState<IntelVerification | "all">("all")
  const [showOwn, setShowOwn] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(params.get("focus"))

  const { data: workforce } = useWorkforce()
  const { data, isLoading } = useSupplierIntel({
    q: query || undefined,
    country: country === "all" ? undefined : country,
    type: type === "all" ? undefined : type,
    verification: verification === "all" ? undefined : verification,
  })
  const records = useMemo(() => data?.records ?? [], [data])
  const selected = records.find((r) => r.id === selectedId) ?? null
  const handleSelect = useCallback((id: string) => setSelectedId(id), [])
  const ownSuppliers = useMemo(() => (showOwn ? (data?.ownSuppliers ?? []) : []), [showOwn, data])

  return (
    <div className="space-y-4">
      <MapDataSearch provider={workforce ? workforce.sources.activePlacesProvider : undefined} />

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
          <form
            className="flex flex-1 gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              setQuery(q.trim())
            }}
          >
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search discovered suppliers by product, material, name or city" />
            <Button type="submit" variant="outline">
              <Search className="size-4" />
            </Button>
          </form>
          <div className="flex flex-wrap gap-2">
            <Select value={country} onValueChange={(v) => setCountry(String(v))}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All countries</SelectItem>
                {(data?.countries ?? []).map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={type} onValueChange={(v) => setType(v as IntelType | "all")}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                {Object.entries(TYPE_LABELS).map(([k, label]) => (
                  <SelectItem key={k} value={k}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={verification} onValueChange={(v) => setVerification(v as IntelVerification | "all")}>
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any verification</SelectItem>
                <SelectItem value="VERIFIED">Verified by your team</SelectItem>
                <SelectItem value="UNVERIFIED">Unverified (sourced)</SelectItem>
                <SelectItem value="REJECTED">Ruled out</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <NewAssignmentDialog defaultAgentKey="supplier_discovery" />
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <Card className="order-2 lg:order-1">
          <CardContent className="max-h-[560px] divide-y divide-border overflow-y-auto p-0">
            {records.map((r) => {
              const v = VERIFICATION_TONES[r.verificationStatus]
              return (
                <button key={r.id} type="button" onClick={() => setSelectedId(r.id)} className={`block w-full px-4 py-3 text-left hover:bg-muted/40 ${r.id === selectedId ? "bg-muted/60" : ""}`}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-ink">{r.name}</p>
                    <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: INTEL_COLORS[r.verificationStatus] }} title={v.label} />
                  </div>
                  <p className="text-xs text-ink-muted">
                    {TYPE_LABELS[r.supplierType]} · {[r.city, r.country].filter(Boolean).join(", ")}
                  </p>
                  {r.productCategories.length > 0 && <p className="truncate text-xs text-ink-faint">{r.productCategories.join(", ")}</p>}
                </button>
              )
            })}
            {!isLoading && records.length === 0 && (
              <p className="px-4 py-10 text-center text-sm text-ink-muted">No discovered suppliers yet. Search map data above, or assign the Global Supplier Discovery Agent a sourcing task.</p>
            )}
          </CardContent>
        </Card>

        <div className="order-1 space-y-2 lg:order-2">
          <div className="h-[460px] overflow-hidden rounded-xl border border-border lg:h-[560px]">
            <SourcingMapCanvas records={records} ownSuppliers={ownSuppliers} selectedId={selectedId} onSelect={handleSelect} />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: INTEL_COLORS.VERIFIED }} /> Verified by your team</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: INTEL_COLORS.UNVERIFIED }} /> Unverified — from cited sources</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: INTEL_COLORS.REJECTED }} /> Ruled out</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full border border-dashed border-ink-faint" /> Dashed = approximate location</span>
            <label className="flex items-center gap-1.5">
              <Checkbox checked={showOwn} onCheckedChange={(c) => setShowOwn(!!c)} />
              <span className="size-2.5 rounded-full" style={{ background: INTEL_COLORS.OWN }} /> Your existing suppliers ({data ? `${data.ownSuppliers.length} of ${data.ownSupplierTotal} mapped` : "…"})
            </label>
          </div>
        </div>
      </div>

      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelectedId(null)}>
        <SheetContent className="w-full sm:max-w-md">
          {selected && (
            <>
              <SheetHeader>
                <SheetTitle>{selected.name}</SheetTitle>
              </SheetHeader>
              <SupplierProfile record={selected} canManage={!!workforce?.canManage} />
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
