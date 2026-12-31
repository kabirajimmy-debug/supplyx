"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Check, Copy, Mail, Trash2, Upload } from "lucide-react"

import { useCreateTransportJob } from "@/hooks/use-transport"
import { useFileUpload } from "@/hooks/use-file-upload"
import {
  SHIPMENT_TYPES_TRANSPORT,
  TRANSPORT_VEHICLE_TYPES,
  PRICING_MODES,
  TRANSPORT_JOB_DOCUMENT_TYPES,
  type TransportJobInput,
} from "@/lib/validations/transport"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const SHIPMENT_TYPE_LABELS: Record<string, string> = {
  FTL: "Full Truck Load (FTL)",
  LTL: "Less than Truck Load (LTL)",
  CONTAINER: "Container",
  AIR: "Air Freight",
  RAIL: "Rail Freight",
  SEA: "Sea Freight",
  COURIER: "Courier / Parcel",
  PROJECT_CARGO: "Project Cargo",
}

const VEHICLE_TYPE_LABELS: Record<string, string> = {
  PICKUP_TRUCK: "Pickup truck",
  SMALL_TRUCK: "Small truck",
  BOX_TRUCK: "Box truck",
  FLATBED: "Flatbed",
  LOWBED: "Lowbed",
  TIPPER: "Tipper",
  REFRIGERATED_TRUCK: "Refrigerated truck",
  CONTAINER_TRUCK: "Container truck",
  TANKER: "Tanker",
  MOTORCYCLE: "Motorcycle",
  VAN: "Van",
  AIR_CARGO: "Air cargo",
  SEA_FREIGHT: "Sea freight",
  ANY_SUITABLE: "Any suitable vehicle",
}

const DOC_TYPE_LABELS: Record<string, string> = {
  commercial_invoice: "Commercial Invoice",
  packing_list: "Packing List",
  bill_of_lading: "Bill of Lading",
  purchase_order: "Purchase Order",
  customs_documents: "Customs Documents",
  certificate_of_origin: "Certificate of Origin",
  insurance_documents: "Insurance Documents",
  cargo_photo: "Cargo Photo",
  other: "Other",
}

const CURRENCIES = ["USD", "UGX", "KES", "TZS", "RWF", "NGN", "ZAR", "EUR", "GBP"]

const STEPS = ["Shipment", "Route", "Transport", "Pricing", "Documents", "Review"] as const

interface FormState {
  cargoDescription: string
  cargoCategory: string
  shipmentType: (typeof SHIPMENT_TYPES_TRANSPORT)[number] | ""
  weightTonnes: string
  numberOfPackages: string
  dimensions: string
  volumeCbm: string
  dangerousGoods: boolean
  cargoValue: string
  cargoValueCurrency: string

  originCountry: string
  originCity: string
  originArea: string
  originAddress: string
  originContactName: string
  originContactPhone: string
  pickupDate: string
  pickupWindow: string

  destCountry: string
  destCity: string
  destArea: string
  destAddress: string
  destContactName: string
  destContactPhone: string
  deliveryDate: string
  deliveryWindow: string

  vehicleType: (typeof TRANSPORT_VEHICLE_TYPES)[number] | ""
  vehicleCapacityTonnes: string
  numberOfVehiclesRequired: string
  refrigerationRequired: boolean
  temperatureRangeC: string
  liftGateRequired: boolean
  craneRequired: boolean
  specialHandlingRequired: boolean
  escortRequired: boolean
  insuranceRequired: boolean

  pricingMode: (typeof PRICING_MODES)[number]
  currency: string
  budgetAmount: string
  priceNegotiable: boolean
  specialInstructions: string
}

const INITIAL_STATE: FormState = {
  cargoDescription: "",
  cargoCategory: "",
  shipmentType: "",
  weightTonnes: "",
  numberOfPackages: "",
  dimensions: "",
  volumeCbm: "",
  dangerousGoods: false,
  cargoValue: "",
  cargoValueCurrency: "USD",

  originCountry: "",
  originCity: "",
  originArea: "",
  originAddress: "",
  originContactName: "",
  originContactPhone: "",
  pickupDate: "",
  pickupWindow: "",

  destCountry: "",
  destCity: "",
  destArea: "",
  destAddress: "",
  destContactName: "",
  destContactPhone: "",
  deliveryDate: "",
  deliveryWindow: "",

  vehicleType: "",
  vehicleCapacityTonnes: "",
  numberOfVehiclesRequired: "",
  refrigerationRequired: false,
  temperatureRangeC: "",
  liftGateRequired: false,
  craneRequired: false,
  specialHandlingRequired: false,
  escortRequired: false,
  insuranceRequired: false,

  pricingMode: "REQUEST_QUOTES",
  currency: "USD",
  budgetAmount: "",
  priceNegotiable: false,
  specialInstructions: "",
}

interface PendingDocument {
  type: (typeof TRANSPORT_JOB_DOCUMENT_TYPES)[number]
  fileUrl: string
  fileName: string
}

const DRAFT_KEY = "supplyx:transport-job-draft"

interface Draft {
  step: number
  form: FormState
  pendingDocs: PendingDocument[]
  savedAt: string
}

function loadDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Draft
    if (!parsed.form?.cargoDescription && parsed.pendingDocs?.length === 0) return null
    return parsed
  } catch {
    return null
  }
}

function saveDraft(draft: Draft) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
  } catch {
    // localStorage unavailable (private browsing, etc.) — autosave silently no-ops
  }
}

function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY)
  } catch {
    // ignore
  }
}

export function TransportJobWizard({ onDone }: { onDone: () => void }) {
  const router = useRouter()
  // Lazy initializers read any saved draft once, before first render — restoring
  // state this way (rather than via a mount effect calling setState) avoids an
  // extra cascading render.
  const [initialDraft] = useState(() => loadDraft())
  const [step, setStep] = useState(() => initialDraft?.step ?? 0)
  const [form, setForm] = useState<FormState>(() => initialDraft?.form ?? INITIAL_STATE)
  const [pendingDocs, setPendingDocs] = useState<PendingDocument[]>(() => initialDraft?.pendingDocs ?? [])
  const [docType, setDocType] = useState<(typeof TRANSPORT_JOB_DOCUMENT_TYPES)[number]>("commercial_invoice")
  const [posted, setPosted] = useState<{ id: string; jobNumber: string | null } | null>(null)
  const [isPublishing, setIsPublishing] = useState(false)
  const [restoredAt, setRestoredAt] = useState<string | null>(initialDraft?.savedAt ?? null)

  const createMutation = useCreateTransportJob()
  const { upload, isUploading } = useFileUpload()

  useEffect(() => {
    if (initialDraft) toast.info("Restored your saved draft — continue where you left off")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Autosave on every change, so closing the tab, refreshing, or a crash never loses progress.
  useEffect(() => {
    if (posted) return
    saveDraft({ step, form, pendingDocs, savedAt: new Date().toISOString() })
  }, [step, form, pendingDocs, posted])

  function discardDraft() {
    clearDraft()
    setForm(INITIAL_STATE)
    setStep(0)
    setPendingDocs([])
    setRestoredAt(null)
    toast.success("Draft discarded")
  }

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  function canAdvance() {
    if (step === 0) return form.cargoDescription.trim().length > 0
    if (step === 1) return form.originCity.trim().length > 0 && form.destCity.trim().length > 0
    return true
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const { fileUrl, fileName } = await upload(file, "TransportJob", "new")
      setPendingDocs((docs) => [...docs, { type: docType, fileUrl, fileName }])
      toast.success("File attached")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed")
    } finally {
      e.target.value = ""
    }
  }

  async function handlePublish() {
    const originLocation = [form.originCity, form.originCountry].filter(Boolean).join(", ") || form.originCity
    const destLocation = [form.destCity, form.destCountry].filter(Boolean).join(", ") || form.destCity

    const payload: TransportJobInput = {
      cargoDescription: form.cargoDescription,
      cargoCategory: form.cargoCategory || undefined,
      shipmentType: form.shipmentType || undefined,
      weightTonnes: form.weightTonnes ? Number(form.weightTonnes) : undefined,
      numberOfPackages: form.numberOfPackages ? Number(form.numberOfPackages) : undefined,
      dimensions: form.dimensions || undefined,
      volumeCbm: form.volumeCbm ? Number(form.volumeCbm) : undefined,
      dangerousGoods: form.dangerousGoods,
      cargoValue: form.cargoValue ? Number(form.cargoValue) : undefined,
      cargoValueCurrency: form.cargoValue ? form.cargoValueCurrency : undefined,

      originLocation,
      originCountry: form.originCountry || undefined,
      originCity: form.originCity || undefined,
      originArea: form.originArea || undefined,
      originAddress: form.originAddress || undefined,
      originContactName: form.originContactName || undefined,
      originContactPhone: form.originContactPhone || undefined,
      pickupDate: form.pickupDate || undefined,
      pickupWindow: form.pickupWindow || undefined,

      destLocation,
      destCountry: form.destCountry || undefined,
      destCity: form.destCity || undefined,
      destArea: form.destArea || undefined,
      destAddress: form.destAddress || undefined,
      destContactName: form.destContactName || undefined,
      destContactPhone: form.destContactPhone || undefined,
      deliveryDate: form.deliveryDate || undefined,
      deliveryWindow: form.deliveryWindow || undefined,

      vehicleType: form.vehicleType || undefined,
      vehicleCapacityTonnes: form.vehicleCapacityTonnes ? Number(form.vehicleCapacityTonnes) : undefined,
      numberOfVehiclesRequired: form.numberOfVehiclesRequired ? Number(form.numberOfVehiclesRequired) : undefined,
      refrigerationRequired: form.refrigerationRequired,
      temperatureRangeC: form.temperatureRangeC || undefined,
      liftGateRequired: form.liftGateRequired,
      craneRequired: form.craneRequired,
      specialHandlingRequired: form.specialHandlingRequired,
      escortRequired: form.escortRequired,
      insuranceRequired: form.insuranceRequired,

      pricingMode: form.pricingMode,
      currency: form.currency,
      budgetAmount: form.pricingMode === "FIXED_PRICE" && form.budgetAmount ? Number(form.budgetAmount) : undefined,
      priceNegotiable: form.priceNegotiable,
      specialInstructions: form.specialInstructions || undefined,
    }

    setIsPublishing(true)
    try {
      const created = await createMutation.mutateAsync(payload)
      for (const doc of pendingDocs) {
        await addTransportJobDocumentDirect(created.id, doc)
      }
      setPosted(created)
      clearDraft()
      toast.success("Transport job published")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't publish job")
    } finally {
      setIsPublishing(false)
    }
  }

  // pendingDocs need the just-created job's id, which addDocMutation (bound at render time
  // to posted?.id) doesn't have yet — call the API directly instead of through the hook.
  async function addTransportJobDocumentDirect(jobId: string, doc: PendingDocument) {
    await fetch(`/api/v1/transport-jobs/${jobId}/documents`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(doc),
    })
  }

  if (posted) {
    const shareUrl = typeof window !== "undefined" ? `${window.location.origin}/transport/jobs/${posted.id}` : ""
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Transport job published</CardTitle>
          <CardDescription>Job ID: {posted.jobNumber ?? posted.id}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-ink-muted">Share this link with transporters — no account needed for them to view the job and submit a quote.</p>
          <div className="flex flex-wrap items-center gap-2">
            <Input readOnly value={shareUrl} className="flex-1 min-w-64" />
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                navigator.clipboard.writeText(shareUrl)
                toast.success("Link copied")
              }}
            >
              <Copy className="size-4" /> Copy link
            </Button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`Transport request: ${shareUrl}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "outline" })}
            >
              Share via WhatsApp
            </a>
            <a
              href={`mailto:?subject=${encodeURIComponent(`Transport request ${posted.jobNumber ?? ""}`)}&body=${encodeURIComponent(shareUrl)}`}
              className={buttonVariants({ variant: "outline" })}
            >
              <Mail className="size-4" /> Share via email
            </a>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" onClick={() => router.push(`/dashboard/logistics/transport/${posted.id}`)}>
              View job & matched transporters
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Post a transport job</CardTitle>
        <div className="mt-2 flex flex-wrap gap-2">
          {STEPS.map((label, i) => (
            <span
              key={label}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                i === step ? "bg-brand text-white" : i < step ? "bg-success-tint text-success" : "bg-muted text-ink-faint"
              }`}
            >
              {i + 1}. {label}
            </span>
          ))}
        </div>
        {restoredAt && (
          <div className="mt-2 flex items-center justify-between rounded-lg bg-info-tint px-3 py-2 text-xs text-info">
            <span>Draft restored from {new Date(restoredAt).toLocaleString()}</span>
            <button type="button" onClick={discardDraft} className="font-semibold underline">
              Discard draft & start over
            </button>
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {step === 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Input placeholder="Cargo / commodity (e.g. Steel products)" value={form.cargoDescription} onChange={(e) => set("cargoDescription", e.target.value)} className="sm:col-span-2" />
            <Input placeholder="Cargo category" value={form.cargoCategory} onChange={(e) => set("cargoCategory", e.target.value)} />
            <Select value={form.shipmentType || "__none"} onValueChange={(v) => set("shipmentType", v === "__none" ? "" : (v as FormState["shipmentType"]))}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">Shipment type</SelectItem>
                {SHIPMENT_TYPES_TRANSPORT.map((t) => (
                  <SelectItem key={t} value={t}>
                    {SHIPMENT_TYPE_LABELS[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input type="number" step="0.1" placeholder="Weight (tonnes)" value={form.weightTonnes} onChange={(e) => set("weightTonnes", e.target.value)} />
            <Input type="number" placeholder="Number of packages / pallets" value={form.numberOfPackages} onChange={(e) => set("numberOfPackages", e.target.value)} />
            <Input placeholder="Dimensions (L x W x H)" value={form.dimensions} onChange={(e) => set("dimensions", e.target.value)} />
            <Input type="number" step="0.1" placeholder="Volume (CBM)" value={form.volumeCbm} onChange={(e) => set("volumeCbm", e.target.value)} />
            <Input type="number" step="0.01" placeholder="Cargo value (optional, private)" value={form.cargoValue} onChange={(e) => set("cargoValue", e.target.value)} />
            <label className="flex items-center gap-2 text-sm text-ink sm:col-span-2">
              <Checkbox checked={form.dangerousGoods} onCheckedChange={(v) => set("dangerousGoods", v === true)} />
              Dangerous goods / hazmat
            </label>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Origin</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <Input placeholder="Country" value={form.originCountry} onChange={(e) => set("originCountry", e.target.value)} />
                <Input placeholder="City" value={form.originCity} onChange={(e) => set("originCity", e.target.value)} />
                <Input placeholder="Pickup area" value={form.originArea} onChange={(e) => set("originArea", e.target.value)} />
                <Input placeholder="Exact address (kept private until booked)" value={form.originAddress} onChange={(e) => set("originAddress", e.target.value)} className="sm:col-span-3" />
                <Input placeholder="Pickup contact person" value={form.originContactName} onChange={(e) => set("originContactName", e.target.value)} />
                <Input placeholder="Phone number" value={form.originContactPhone} onChange={(e) => set("originContactPhone", e.target.value)} />
                <Input type="date" value={form.pickupDate} onChange={(e) => set("pickupDate", e.target.value)} />
                <Input placeholder="Pickup time window (e.g. 08:00-12:00)" value={form.pickupWindow} onChange={(e) => set("pickupWindow", e.target.value)} className="sm:col-span-2" />
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Destination</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <Input placeholder="Country" value={form.destCountry} onChange={(e) => set("destCountry", e.target.value)} />
                <Input placeholder="City" value={form.destCity} onChange={(e) => set("destCity", e.target.value)} />
                <Input placeholder="Delivery area" value={form.destArea} onChange={(e) => set("destArea", e.target.value)} />
                <Input placeholder="Exact address (kept private until booked)" value={form.destAddress} onChange={(e) => set("destAddress", e.target.value)} className="sm:col-span-3" />
                <Input placeholder="Delivery contact person" value={form.destContactName} onChange={(e) => set("destContactName", e.target.value)} />
                <Input placeholder="Phone number" value={form.destContactPhone} onChange={(e) => set("destContactPhone", e.target.value)} />
                <Input type="date" value={form.deliveryDate} onChange={(e) => set("deliveryDate", e.target.value)} />
                <Input placeholder="Delivery time window" value={form.deliveryWindow} onChange={(e) => set("deliveryWindow", e.target.value)} className="sm:col-span-2" />
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="grid gap-3 sm:grid-cols-3">
            <Select value={form.vehicleType || "__none"} onValueChange={(v) => set("vehicleType", v === "__none" ? "" : (v as FormState["vehicleType"]))}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">Vehicle type required</SelectItem>
                {TRANSPORT_VEHICLE_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {VEHICLE_TYPE_LABELS[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input type="number" step="0.1" placeholder="Required capacity (tonnes)" value={form.vehicleCapacityTonnes} onChange={(e) => set("vehicleCapacityTonnes", e.target.value)} />
            <Input type="number" placeholder="Number of vehicles required" value={form.numberOfVehiclesRequired} onChange={(e) => set("numberOfVehiclesRequired", e.target.value)} />
            <div className="grid gap-2 sm:col-span-3 sm:grid-cols-3">
              <label className="flex items-center gap-2 text-sm text-ink">
                <Checkbox checked={form.refrigerationRequired} onCheckedChange={(v) => set("refrigerationRequired", v === true)} />
                Refrigeration required
              </label>
              <label className="flex items-center gap-2 text-sm text-ink">
                <Checkbox checked={form.liftGateRequired} onCheckedChange={(v) => set("liftGateRequired", v === true)} />
                Lift gate required
              </label>
              <label className="flex items-center gap-2 text-sm text-ink">
                <Checkbox checked={form.craneRequired} onCheckedChange={(v) => set("craneRequired", v === true)} />
                Crane required
              </label>
              <label className="flex items-center gap-2 text-sm text-ink">
                <Checkbox checked={form.specialHandlingRequired} onCheckedChange={(v) => set("specialHandlingRequired", v === true)} />
                Special handling required
              </label>
              <label className="flex items-center gap-2 text-sm text-ink">
                <Checkbox checked={form.escortRequired} onCheckedChange={(v) => set("escortRequired", v === true)} />
                Escort required
              </label>
              <label className="flex items-center gap-2 text-sm text-ink">
                <Checkbox checked={form.insuranceRequired} onCheckedChange={(v) => set("insuranceRequired", v === true)} />
                Insurance required
              </label>
            </div>
            {form.refrigerationRequired && (
              <Input placeholder="Temperature range (e.g. 2°C to 8°C)" value={form.temperatureRangeC} onChange={(e) => set("temperatureRangeC", e.target.value)} className="sm:col-span-3" />
            )}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="grid gap-2 sm:grid-cols-3">
              {PRICING_MODES.map((mode) => (
                <label key={mode} className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm ${form.pricingMode === mode ? "border-brand bg-brand/5" : "border-border"}`}>
                  <input type="radio" name="pricingMode" checked={form.pricingMode === mode} onChange={() => set("pricingMode", mode)} />
                  {mode === "REQUEST_QUOTES" ? "Request Quotes" : mode === "FIXED_PRICE" ? "Fixed Price" : "Negotiable"}
                </label>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Select value={form.currency} onValueChange={(v) => v && set("currency", v)}>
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
              {form.pricingMode === "FIXED_PRICE" && (
                <Input type="number" step="0.01" placeholder="Budget amount" value={form.budgetAmount} onChange={(e) => set("budgetAmount", e.target.value)} />
              )}
              {form.pricingMode !== "FIXED_PRICE" && (
                <label className="flex items-center gap-2 text-sm text-ink">
                  <Checkbox checked={form.priceNegotiable} onCheckedChange={(v) => set("priceNegotiable", v === true)} />
                  Price negotiable
                </label>
              )}
            </div>
            <textarea
              placeholder="Additional transport requirements (e.g. cargo must be covered from rain, driver must have border-crossing experience...)"
              value={form.specialInstructions}
              onChange={(e) => set("specialInstructions", e.target.value)}
              className="min-h-24 w-full rounded-lg border border-input bg-transparent p-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <p className="text-sm text-ink-muted">Optional — attach commercial or customs documents. These stay private to your dashboard and are not shown on the public share link.</p>
            {pendingDocs.length > 0 && (
              <ul className="space-y-1.5">
                {pendingDocs.map((d, i) => (
                  <li key={i} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
                    <span>
                      {DOC_TYPE_LABELS[d.type]} — {d.fileName}
                    </span>
                    <Button size="icon-sm" variant="ghost" onClick={() => setPendingDocs((docs) => docs.filter((_, idx) => idx !== i))}>
                      <Trash2 className="size-4 text-danger" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Select value={docType} onValueChange={(v) => v && setDocType(v as (typeof TRANSPORT_JOB_DOCUMENT_TYPES)[number])}>
                <SelectTrigger className="w-56">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TRANSPORT_JOB_DOCUMENT_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {DOC_TYPE_LABELS[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <input type="file" className="hidden" id="transport-job-doc-input" onChange={handleFileSelected} />
              <Button type="button" variant="outline" disabled={isUploading} onClick={() => document.getElementById("transport-job-doc-input")?.click()}>
                <Upload className="size-4" /> {isUploading ? "Uploading..." : "Attach file"}
              </Button>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-3 text-sm">
            <p className="text-ink-muted">Review before publishing — transporters with the link will see everything except exact addresses and contact details.</p>
            <div className="grid gap-2 rounded-lg border border-border p-4 sm:grid-cols-2">
              <p><span className="text-ink-muted">Cargo:</span> {form.cargoDescription || "—"}</p>
              <p><span className="text-ink-muted">Shipment type:</span> {form.shipmentType ? SHIPMENT_TYPE_LABELS[form.shipmentType] : "—"}</p>
              <p><span className="text-ink-muted">Weight:</span> {form.weightTonnes ? `${form.weightTonnes}t` : "—"}</p>
              <p><span className="text-ink-muted">Route:</span> {[form.originCity, form.originCountry].filter(Boolean).join(", ")} &rarr; {[form.destCity, form.destCountry].filter(Boolean).join(", ")}</p>
              <p><span className="text-ink-muted">Pickup:</span> {form.pickupDate || "—"} {form.pickupWindow}</p>
              <p><span className="text-ink-muted">Delivery:</span> {form.deliveryDate || "—"} {form.deliveryWindow}</p>
              <p><span className="text-ink-muted">Vehicle:</span> {form.vehicleType ? VEHICLE_TYPE_LABELS[form.vehicleType] : "Any suitable"}</p>
              <p><span className="text-ink-muted">Pricing:</span> {form.pricingMode.replaceAll("_", " ")} ({form.currency})</p>
              <p><span className="text-ink-muted">Documents attached:</span> {pendingDocs.length}</p>
            </div>
          </div>
        )}

        <div className="flex justify-between pt-2">
          <div>
            {step === 0 ? (
              <Button type="button" variant="outline" onClick={onDone}>
                Cancel
              </Button>
            ) : (
              <Button type="button" variant="outline" onClick={() => setStep((s) => s - 1)}>
                Back
              </Button>
            )}
          </div>
          {step < STEPS.length - 1 ? (
            <Button type="button" onClick={() => setStep((s) => s + 1)} disabled={!canAdvance()}>
              Next
            </Button>
          ) : (
            <Button type="button" onClick={handlePublish} disabled={isPublishing}>
              <Check className="size-4" /> Publish & generate share link
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
