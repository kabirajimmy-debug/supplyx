"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Plus, Trash2, FileText } from "lucide-react"

import {
  useAddCargoLine,
  useDeleteCargoLine,
  useAddShipmentLeg,
  useUpdateShipmentLeg,
  useDeleteShipmentLeg,
  useUpdateShipment,
  useAddPortEvent,
  useDeletePortEvent,
  useShipmentAuditTrail,
  type ShipmentCargoLine,
  type ShipmentLeg,
  type ShipmentDetail,
  type PortOperationEvent,
} from "@/hooks/use-shipments"
import { useCarrierOptions } from "@/hooks/use-carriers"
import { useProductsOptions } from "@/hooks/use-products"
import { useHsCodesOptions } from "@/hooks/use-hs-codes"
import { INCOTERMS, SHIPMENT_TYPES, CUSTOMS_STATUSES, CUSTOMS_REGIMES, PORT_EVENT_TYPES } from "@/lib/validations/logistics"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { StatusBadge } from "@/components/status-badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SheetTable, type SheetColumn } from "@/components/dashboard/sheet-table"

const CUSTOMS_STATUS_TONE: Record<string, "success" | "warning" | "danger" | "faint"> = {
  DRAFT: "faint",
  DOCUMENTS_PENDING: "faint",
  AWAITING_BROKER_REVIEW: "warning",
  SUBMITTED_TO_CUSTOMS: "warning",
  CUSTOMS_QUERY: "danger",
  INSPECTION_REQUIRED: "warning",
  AWAITING_PAYMENT: "warning",
  CUSTOMS_RELEASED: "success",
  CLEARED_FOR_EXIT: "success",
  IN_TRANSIT: "success",
  ARRIVED_AT_DESTINATION: "success",
  CUSTOMS_CLOSURE_COMPLETE: "success",
}

export function ShipmentInfoSection({ shipment, shipmentId }: { shipment: ShipmentDetail; shipmentId: string }) {
  const { data: carriersData } = useCarrierOptions()
  const updateMutation = useUpdateShipment(shipmentId)

  async function handleUpdate(field: string, value: string | null) {
    try {
      await updateMutation.mutateAsync({ [field]: value || null })
      toast.success("Updated")
    } catch {
      toast.error("Couldn't update")
    }
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Shipment type</p>
        <Select value={shipment.shipmentType ?? "__none"} onValueChange={(v) => handleUpdate("shipmentType", v === "__none" ? null : v)}>
          <SelectTrigger className="h-9 text-sm">
            <SelectValue placeholder="Not set" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none">Not set</SelectItem>
            {SHIPMENT_TYPES.map((t) => (
              <SelectItem key={t} value={t} className="capitalize">
                {t.toLowerCase()}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Priority</p>
        <Select value={shipment.priority} onValueChange={(v) => v && handleUpdate("priority", v)}>
          <SelectTrigger className="h-9 text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="NORMAL">Normal</SelectItem>
            <SelectItem value="URGENT">Urgent</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Freight forwarder</p>
        <Select
          value={shipment.freightForwarder?.id ?? "__none"}
          onValueChange={(v) => handleUpdate("freightForwarderId", v === "__none" ? null : v)}
        >
          <SelectTrigger className="h-9 text-sm">
            <SelectValue placeholder="Not assigned" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none">Not assigned</SelectItem>
            {carriersData?.carriers.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Incoterm</p>
        <Select value={shipment.incoterm ?? "__none"} onValueChange={(v) => handleUpdate("incoterm", v === "__none" ? null : v)}>
          <SelectTrigger className="h-9 text-sm">
            <SelectValue placeholder="Not set" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none">Not set</SelectItem>
            {INCOTERMS.map((t) => (
              <SelectItem key={t} value={t}>
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Customer</p>
        <p className="text-sm text-ink">{shipment.customerName ?? "—"}</p>
      </div>
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Booking reference</p>
        <p className="text-sm text-ink">{shipment.bookingReference ?? "—"}</p>
      </div>
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Incoterm location</p>
        <p className="text-sm text-ink">{shipment.incotermLocation ?? "—"}</p>
      </div>
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Origin (door-to-door)</p>
        <p className="text-sm text-ink">
          {[shipment.originFacility, shipment.originCity, shipment.originCountry].filter(Boolean).join(", ") || "—"}
        </p>
      </div>
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Destination (door-to-door)</p>
        <p className="text-sm text-ink">{[shipment.destFacility, shipment.destCity, shipment.destCountry].filter(Boolean).join(", ") || "—"}</p>
      </div>
    </div>
  )
}

export function ShipmentCustomsSection({ shipment, shipmentId }: { shipment: ShipmentDetail; shipmentId: string }) {
  const updateMutation = useUpdateShipment(shipmentId)
  const [declarationNumber, setDeclarationNumber] = useState(shipment.customsDeclarationNumber ?? "")
  const [broker, setBroker] = useState(shipment.customsBroker ?? "")
  const [dutiesAmount, setDutiesAmount] = useState(shipment.dutiesAmount ?? "")
  const [taxesAmount, setTaxesAmount] = useState(shipment.taxesAmount ?? "")
  const [customsOffice, setCustomsOffice] = useState(shipment.customsOffice ?? "")
  const [customsProcedureCode, setCustomsProcedureCode] = useState(shipment.customsProcedureCode ?? "")
  const [customsReleaseNumber, setCustomsReleaseNumber] = useState(shipment.customsReleaseNumber ?? "")
  const [masterBlNumber, setMasterBlNumber] = useState(shipment.masterBlNumber ?? "")
  const [houseBlNumber, setHouseBlNumber] = useState(shipment.houseBlNumber ?? "")
  const [exchangeRate, setExchangeRate] = useState(shipment.exchangeRate ?? "")

  async function handleStatusChange(status: string | null) {
    try {
      await updateMutation.mutateAsync({
        customsStatus: !status || status === "__none" ? null : (status as (typeof CUSTOMS_STATUSES)[number]),
      })
      toast.success("Customs status updated")
    } catch {
      toast.error("Couldn't update customs status")
    }
  }

  async function handleRegimeChange(regime: string | null) {
    try {
      await updateMutation.mutateAsync({
        customsRegime: !regime || regime === "__none" ? null : (regime as (typeof CUSTOMS_REGIMES)[number]),
      })
      toast.success("Customs regime updated")
    } catch {
      toast.error("Couldn't update customs regime")
    }
  }

  async function handleSaveText() {
    try {
      await updateMutation.mutateAsync({
        customsDeclarationNumber: declarationNumber || null,
        customsBroker: broker || null,
        customsOffice: customsOffice || null,
        customsProcedureCode: customsProcedureCode || null,
        customsReleaseNumber: customsReleaseNumber || null,
        masterBlNumber: masterBlNumber || null,
        houseBlNumber: houseBlNumber || null,
      })
      toast.success("Saved")
    } catch {
      toast.error("Couldn't save")
    }
  }

  async function handleSaveAmounts() {
    const duties = dutiesAmount === "" ? null : Number(dutiesAmount)
    const taxes = taxesAmount === "" ? null : Number(taxesAmount)
    const rate = exchangeRate === "" ? null : Number(exchangeRate)
    if ((duties !== null && Number.isNaN(duties)) || (taxes !== null && Number.isNaN(taxes)) || (rate !== null && Number.isNaN(rate))) {
      toast.error("Enter a valid amount")
      return
    }
    try {
      await updateMutation.mutateAsync({ dutiesAmount: duties, taxesAmount: taxes, exchangeRate: rate })
      toast.success("Saved")
    } catch {
      toast.error("Couldn't save")
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Customs regime</span>
        <Select value={shipment.customsRegime ?? "__none"} onValueChange={handleRegimeChange}>
          <SelectTrigger className="h-8 w-56 text-xs">
            <SelectValue placeholder="Not set" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none">Not set</SelectItem>
            {CUSTOMS_REGIMES.map((r) => (
              <SelectItem key={r} value={r} className="capitalize">
                {r.replaceAll("_", " ").toLowerCase()}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Customs status</span>
        <Select value={shipment.customsStatus ?? "__none"} onValueChange={handleStatusChange}>
          <SelectTrigger className="h-8 w-56 text-xs">
            <SelectValue placeholder="Not set" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none">Not set</SelectItem>
            {CUSTOMS_STATUSES.map((s) => (
              <SelectItem key={s} value={s} className="capitalize">
                {s.replaceAll("_", " ").toLowerCase()}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {shipment.customsStatus && (
          <StatusBadge
            label={shipment.customsStatus.replaceAll("_", " ")}
            tone={CUSTOMS_STATUS_TONE[shipment.customsStatus] ?? "faint"}
          />
        )}
        <div className="ml-auto flex gap-2">
          <Link
            href={`/dashboard/logistics/customs/declarations?shipmentId=${shipmentId}`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <FileText className="size-4" /> View declarations
          </Link>
          <Link href={`/dashboard/logistics/customs/declarations/new?shipmentId=${shipmentId}`} className={buttonVariants({ size: "sm" })}>
            <Plus className="size-4" /> Create customs declaration
          </Link>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Input placeholder="Declaration number" value={declarationNumber} onChange={(e) => setDeclarationNumber(e.target.value)} onBlur={handleSaveText} />
        <Input placeholder="Customs office / border post" value={customsOffice} onChange={(e) => setCustomsOffice(e.target.value)} onBlur={handleSaveText} />
        <Input placeholder="Procedure code" value={customsProcedureCode} onChange={(e) => setCustomsProcedureCode(e.target.value)} onBlur={handleSaveText} />
        <Input placeholder="Customs broker" value={broker} onChange={(e) => setBroker(e.target.value)} onBlur={handleSaveText} />
        <Input placeholder="Release number" value={customsReleaseNumber} onChange={(e) => setCustomsReleaseNumber(e.target.value)} onBlur={handleSaveText} />
        <Input placeholder="Master B/L number" value={masterBlNumber} onChange={(e) => setMasterBlNumber(e.target.value)} onBlur={handleSaveText} />
        <Input placeholder="House B/L number" value={houseBlNumber} onChange={(e) => setHouseBlNumber(e.target.value)} onBlur={handleSaveText} />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Input
          type="number"
          step="0.01"
          placeholder="Duties amount"
          value={dutiesAmount}
          onChange={(e) => setDutiesAmount(e.target.value)}
          onBlur={handleSaveAmounts}
        />
        <Input
          type="number"
          step="0.01"
          placeholder="Taxes amount"
          value={taxesAmount}
          onChange={(e) => setTaxesAmount(e.target.value)}
          onBlur={handleSaveAmounts}
        />
        <Input
          type="number"
          step="0.000001"
          placeholder="Exchange rate"
          value={exchangeRate}
          onChange={(e) => setExchangeRate(e.target.value)}
          onBlur={handleSaveAmounts}
        />
      </div>
    </div>
  )
}

const CARGO_LINE_DEFAULTS = {
  productId: "",
  description: "",
  qty: "",
  unit: "EA",
  hsCode: "",
  hsDescription: "",
  countryOfOrigin: "",
  netWeightKg: "",
  grossWeightKg: "",
  numberOfPackages: "",
  packageType: "",
  dutyRatePercent: "",
  vatRatePercent: "",
  exciseRatePercent: "",
  requiredPermits: "",
  importRestrictions: "",
}

export function ShipmentCargoSection({ shipmentId, cargoLines }: { shipmentId: string; cargoLines: ShipmentCargoLine[] }) {
  const [line, setLine] = useState(CARGO_LINE_DEFAULTS)
  const { data: productsData } = useProductsOptions()
  const { data: hsCodesData } = useHsCodesOptions()
  const addMutation = useAddCargoLine(shipmentId)
  const deleteMutation = useDeleteCargoLine(shipmentId)

  function field(key: keyof typeof CARGO_LINE_DEFAULTS) {
    return { value: line[key], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setLine((l) => ({ ...l, [key]: e.target.value })) }
  }

  function handleProductChange(v: string | null) {
    const productId = !v || v === "__none" ? "" : v
    const product = productsData?.products.find((p) => p.id === productId)
    setLine((l) => ({
      ...l,
      productId,
      ...(product
        ? {
            description: product.name,
            hsCode: product.hsCode || l.hsCode,
            countryOfOrigin: product.countryOfOrigin || l.countryOfOrigin,
            netWeightKg: product.weightKg ? String(product.weightKg) : l.netWeightKg,
            unit: product.uom || l.unit,
          }
        : {}),
    }))
  }

  function handleHsCodeChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value
    const match = hsCodesData?.hsCodes.find((h) => h.code === value)
    setLine((l) => ({
      ...l,
      hsCode: value,
      ...(match
        ? {
            hsDescription: match.description,
            dutyRatePercent: match.dutyRatePercent ?? l.dutyRatePercent,
            vatRatePercent: match.vatRatePercent ?? l.vatRatePercent,
            exciseRatePercent: match.exciseRatePercent ?? l.exciseRatePercent,
          }
        : {}),
    }))
  }

  async function handleAdd() {
    if (!line.description || !line.qty) {
      toast.error("Description and quantity are required")
      return
    }
    try {
      await addMutation.mutateAsync({
        productId: line.productId || undefined,
        description: line.description,
        qty: Number(line.qty),
        unit: line.unit,
        hsCode: line.hsCode || undefined,
        hsDescription: line.hsDescription || undefined,
        countryOfOrigin: line.countryOfOrigin || undefined,
        netWeightKg: line.netWeightKg ? Number(line.netWeightKg) : undefined,
        grossWeightKg: line.grossWeightKg ? Number(line.grossWeightKg) : undefined,
        numberOfPackages: line.numberOfPackages ? Number(line.numberOfPackages) : undefined,
        packageType: line.packageType || undefined,
        dutyRatePercent: line.dutyRatePercent ? Number(line.dutyRatePercent) : undefined,
        vatRatePercent: line.vatRatePercent ? Number(line.vatRatePercent) : undefined,
        exciseRatePercent: line.exciseRatePercent ? Number(line.exciseRatePercent) : undefined,
        requiredPermits: line.requiredPermits || undefined,
        importRestrictions: line.importRestrictions || undefined,
        dangerousGoods: false,
      })
      setLine(CARGO_LINE_DEFAULTS)
      toast.success("Cargo line added")
    } catch {
      toast.error("Couldn't add cargo line")
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteMutation.mutateAsync(id)
      toast.success("Cargo line removed")
    } catch {
      toast.error("Couldn't remove cargo line")
    }
  }

  const columns: SheetColumn<ShipmentCargoLine>[] = [
    { key: "description", label: "Description" },
    { key: "qty", label: "Qty", align: "right" },
    { key: "unit", label: "Unit" },
    { key: "hsCode", label: "HS code", render: (l) => l.hsCode ?? "—" },
    { key: "countryOfOrigin", label: "Origin", render: (l) => l.countryOfOrigin ?? "—" },
    { key: "netWeightKg", label: "Net wt (kg)", align: "right", render: (l) => l.netWeightKg ?? "—" },
    { key: "grossWeightKg", label: "Gross wt (kg)", align: "right", render: (l) => l.grossWeightKg ?? "—" },
    { key: "numberOfPackages", label: "Pkgs", align: "right", render: (l) => l.numberOfPackages ?? "—" },
    {
      key: "duty",
      label: "Duty / VAT / Excise",
      render: (l) =>
        [
          l.dutyRatePercent ? `Duty ${l.dutyRatePercent}%` : null,
          l.vatRatePercent ? `VAT ${l.vatRatePercent}%` : null,
          l.exciseRatePercent ? `Excise ${l.exciseRatePercent}%` : null,
        ]
          .filter(Boolean)
          .join(" · ") || "—",
    },
    {
      key: "actions",
      label: "",
      render: (l) => (
        <Button size="icon-sm" variant="ghost" onClick={() => handleDelete(l.id)} disabled={deleteMutation.isPending}>
          <Trash2 className="size-4 text-danger" />
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      {cargoLines.length === 0 ? (
        <p className="text-sm text-ink-faint">No cargo lines recorded.</p>
      ) : (
        <SheetTable columns={columns} rows={cargoLines} getRowKey={(l) => l.id} />
      )}
      <div className="space-y-2 rounded-xl border border-border p-4">
        <div className="grid gap-3 sm:grid-cols-5">
          <Select value={line.productId || "__none"} onValueChange={handleProductChange}>
            <SelectTrigger className="sm:col-span-2">
              <SelectValue placeholder="Link to a product to auto-fill HS code, origin, weight" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none">Freeform — no linked product</SelectItem>
              {productsData?.products.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name} ({p.sku})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input placeholder="Description" {...field("description")} className="sm:col-span-3" />
        </div>
        <div className="grid gap-3 sm:grid-cols-5">
          <Input placeholder="Qty" type="number" {...field("qty")} />
          <Input placeholder="Unit" {...field("unit")} />
          <Input placeholder="HS code" list="cargo-hs-code-suggestions" value={line.hsCode} onChange={handleHsCodeChange} />
          <datalist id="cargo-hs-code-suggestions">
            {hsCodesData?.hsCodes.map((h) => (
              <option key={h.id} value={h.code}>
                {h.description}
              </option>
            ))}
          </datalist>
          <Input placeholder="HS tariff description" {...field("hsDescription")} className="sm:col-span-2" />
        </div>
        <div className="grid gap-3 sm:grid-cols-5">
          <Input placeholder="Country of origin" {...field("countryOfOrigin")} />
          <Input type="number" step="0.001" placeholder="Net weight (kg)" {...field("netWeightKg")} />
          <Input type="number" step="0.001" placeholder="Gross weight (kg)" {...field("grossWeightKg")} />
        </div>
        <div className="grid gap-3 sm:grid-cols-5">
          <Input type="number" placeholder="No. of packages" {...field("numberOfPackages")} />
          <Input placeholder="Package type" {...field("packageType")} />
          <Input type="number" step="0.01" placeholder="Duty %" {...field("dutyRatePercent")} />
          <Input type="number" step="0.01" placeholder="VAT %" {...field("vatRatePercent")} />
          <Input type="number" step="0.01" placeholder="Excise %" {...field("exciseRatePercent")} />
        </div>
        <div className="grid gap-3 sm:grid-cols-5">
          <Input placeholder="Required permits" {...field("requiredPermits")} className="sm:col-span-2" />
          <Input placeholder="Import restrictions" {...field("importRestrictions")} className="sm:col-span-2" />
          <Button type="button" onClick={handleAdd} disabled={addMutation.isPending}>
            <Plus className="size-4" /> Add
          </Button>
        </div>
      </div>
    </div>
  )
}

export function ShipmentLegsSection({ shipmentId, legs }: { shipmentId: string; legs: ShipmentLeg[] }) {
  const { data: carriersData } = useCarrierOptions()
  const [mode, setMode] = useState("road")
  const [fromLocation, setFromLocation] = useState("")
  const [toLocation, setToLocation] = useState("")
  const [carrierId, setCarrierId] = useState("")
  const [vesselName, setVesselName] = useState("")
  const [voyageNumber, setVoyageNumber] = useState("")
  const addMutation = useAddShipmentLeg(shipmentId)
  const updateMutation = useUpdateShipmentLeg(shipmentId)
  const deleteMutation = useDeleteShipmentLeg(shipmentId)

  async function handleAdd() {
    if (!fromLocation || !toLocation) {
      toast.error("From and To locations are required")
      return
    }
    try {
      await addMutation.mutateAsync({
        legNumber: legs.length + 1,
        mode: mode as never,
        fromLocation,
        toLocation,
        carrierId: carrierId || undefined,
        vesselName: vesselName || undefined,
        voyageNumber: voyageNumber || undefined,
        status: "PLANNED",
      })
      setFromLocation("")
      setToLocation("")
      setVesselName("")
      setVoyageNumber("")
      toast.success("Leg added")
    } catch {
      toast.error("Couldn't add leg")
    }
  }

  async function handleStatusChange(legId: string, status: string) {
    try {
      await updateMutation.mutateAsync({ legId, status })
      toast.success("Leg status updated")
    } catch {
      toast.error("Couldn't update leg")
    }
  }

  async function handleDelete(legId: string) {
    try {
      await deleteMutation.mutateAsync(legId)
      toast.success("Leg removed")
    } catch {
      toast.error("Couldn't remove leg")
    }
  }

  const columns: SheetColumn<ShipmentLeg>[] = [
    { key: "legNumber", label: "#" },
    { key: "mode", label: "Mode", render: (l) => l.mode.toUpperCase() },
    { key: "route", label: "Route", render: (l) => `${l.fromLocation} → ${l.toLocation}` },
    { key: "carrier", label: "Carrier", render: (l) => l.carrier?.name ?? "—" },
    {
      key: "conveyance",
      label: "Conveyance",
      render: (l) => {
        const conveyance = l.vesselName || l.flightNumber || l.vehicleRegistration
        return conveyance ? `${conveyance}${l.voyageNumber ? ` · Voy. ${l.voyageNumber}` : ""}` : "—"
      },
    },
    {
      key: "status",
      label: "Status",
      render: (l) => (
        <Select value={l.status} onValueChange={(v) => v && handleStatusChange(l.id, v)}>
          <SelectTrigger className="h-8 w-32 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="PLANNED">Planned</SelectItem>
            <SelectItem value="IN_TRANSIT">In transit</SelectItem>
            <SelectItem value="COMPLETE">Complete</SelectItem>
          </SelectContent>
        </Select>
      ),
    },
    {
      key: "actions",
      label: "",
      render: (l) => (
        <Button size="icon-sm" variant="ghost" onClick={() => handleDelete(l.id)} disabled={deleteMutation.isPending}>
          <Trash2 className="size-4 text-danger" />
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      {legs.length === 0 ? (
        <p className="text-sm text-ink-faint">No transport legs recorded — this shipment is treated as a single direct movement.</p>
      ) : (
        <SheetTable columns={columns} rows={legs} getRowKey={(l) => l.id} />
      )}
      <div className="space-y-2 rounded-xl border border-border p-4">
        <div className="grid gap-3 sm:grid-cols-5">
          <Select value={mode} onValueChange={(v) => v && setMode(v)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="sea">Sea</SelectItem>
              <SelectItem value="air">Air</SelectItem>
              <SelectItem value="road">Road</SelectItem>
              <SelectItem value="rail">Rail</SelectItem>
            </SelectContent>
          </Select>
          <Input placeholder="From" value={fromLocation} onChange={(e) => setFromLocation(e.target.value)} />
          <Input placeholder="To" value={toLocation} onChange={(e) => setToLocation(e.target.value)} />
          <Select value={carrierId || "__none"} onValueChange={(v) => setCarrierId(v && v !== "__none" ? v : "")}>
            <SelectTrigger>
              <SelectValue placeholder="Carrier" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none">No carrier</SelectItem>
              {carriersData?.carriers.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button type="button" onClick={handleAdd} disabled={addMutation.isPending}>
            <Plus className="size-4" /> Add leg
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-5">
          <Input placeholder="Vessel / conveyance name" value={vesselName} onChange={(e) => setVesselName(e.target.value)} className="sm:col-span-2" />
          <Input placeholder="Voyage number" value={voyageNumber} onChange={(e) => setVoyageNumber(e.target.value)} className="sm:col-span-2" />
        </div>
      </div>
    </div>
  )
}

const PORT_EVENT_LABELS: Record<string, string> = {
  ARRIVAL: "Arrival",
  BERTHING: "Berthing",
  GATE_IN: "Gate in",
  GATE_OUT: "Gate out",
  INSPECTION_BAY: "Inspection bay",
  CUSTOMS_HOLD: "Customs hold",
  EXIT: "Exit",
}

export function ShipmentPortEventsSection({ shipmentId, events }: { shipmentId: string; events: PortOperationEvent[] }) {
  const [eventType, setEventType] = useState<(typeof PORT_EVENT_TYPES)[number]>("ARRIVAL")
  const [location, setLocation] = useState("")
  const [referenceNumber, setReferenceNumber] = useState("")
  const addMutation = useAddPortEvent(shipmentId)
  const deleteMutation = useDeletePortEvent(shipmentId)

  async function handleAdd() {
    try {
      await addMutation.mutateAsync({ eventType, location: location || undefined, referenceNumber: referenceNumber || undefined })
      setLocation("")
      setReferenceNumber("")
      toast.success("Event recorded")
    } catch {
      toast.error("Couldn't record event")
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteMutation.mutateAsync(id)
      toast.success("Event removed")
    } catch {
      toast.error("Couldn't remove event")
    }
  }

  const columns: SheetColumn<PortOperationEvent>[] = [
    { key: "eventType", label: "Event", render: (e) => PORT_EVENT_LABELS[e.eventType] ?? e.eventType },
    { key: "location", label: "Location", render: (e) => e.location ?? "—" },
    { key: "referenceNumber", label: "Reference", render: (e) => e.referenceNumber ?? "—" },
    { key: "recordedBy", label: "Recorded by", render: (e) => e.recordedBy?.name ?? "—" },
    { key: "recordedAt", label: "Recorded at", render: (e) => new Date(e.recordedAt).toLocaleString() },
    {
      key: "actions",
      label: "",
      render: (e) => (
        <Button size="icon-sm" variant="ghost" onClick={() => handleDelete(e.id)} disabled={deleteMutation.isPending}>
          <Trash2 className="size-4 text-danger" />
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      {events.length === 0 ? (
        <p className="text-sm text-ink-faint">No port or border events recorded yet.</p>
      ) : (
        <SheetTable columns={columns} rows={events} getRowKey={(e) => e.id} />
      )}
      <div className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-4">
        <Select value={eventType} onValueChange={(v) => v && setEventType(v as (typeof PORT_EVENT_TYPES)[number])}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PORT_EVENT_TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {PORT_EVENT_LABELS[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input placeholder="Location / terminal" value={location} onChange={(e) => setLocation(e.target.value)} />
        <Input placeholder="Reference (gate pass, berth, etc.)" value={referenceNumber} onChange={(e) => setReferenceNumber(e.target.value)} />
        <Button type="button" onClick={handleAdd} disabled={addMutation.isPending}>
          <Plus className="size-4" /> Record event
        </Button>
      </div>
    </div>
  )
}

export function ShipmentAuditTrailSection({ shipmentId }: { shipmentId: string }) {
  const { data } = useShipmentAuditTrail(shipmentId)

  if (data.entries.length === 0) {
    return <p className="text-sm text-ink-faint">No audit history recorded for this shipment yet.</p>
  }

  return (
    <ul className="space-y-2">
      {data.entries.map((entry) => (
        <li key={entry.id} className="flex items-center justify-between border-b border-border pb-2 text-sm last:border-0">
          <div>
            <span className="font-medium text-ink">{entry.action.replaceAll("_", " ")}</span>
            <span className="text-ink-muted"> by {entry.user?.name ?? "system"}</span>
          </div>
          <span className="text-xs text-ink-faint">{new Date(entry.createdAt).toLocaleString()}</span>
        </li>
      ))}
    </ul>
  )
}
