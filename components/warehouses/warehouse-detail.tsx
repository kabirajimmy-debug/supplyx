"use client"

import Link from "next/link"

import { useWarehouse } from "@/hooks/use-warehouses"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
import { SheetTable, type SheetColumn } from "@/components/dashboard/sheet-table"
import { CycleCountPanel } from "@/components/warehouses/cycle-count-panel"
import {
  WAREHOUSE_TYPE_LABELS,
  STORAGE_CAPABILITY_LABELS,
  TRANSPORT_ACCESS_LABELS,
  VEHICLE_ACCESS_LABELS,
  LOADING_EQUIPMENT_LABELS,
  SECURITY_FEATURE_LABELS,
  REORDER_METHOD_LABELS,
} from "@/components/warehouses/warehouse-form"
import type { WarehouseContact } from "@/hooks/use-warehouses"

const STATUS_TONE: Record<string, "success" | "warning" | "danger" | "faint"> = {
  ACTIVE: "success",
  INACTIVE: "faint",
  UNDER_MAINTENANCE: "warning",
  CLOSED: "danger",
}

export function WarehouseDetail({ id }: { id: string }) {
  const { data: warehouse } = useWarehouse(id)

  const location = [warehouse.city, warehouse.stateProvince, warehouse.country].filter(Boolean).join(", ")

  const contactColumns: SheetColumn<WarehouseContact>[] = [
    { key: "name", label: "Name" },
    { key: "title", label: "Title", render: (c) => c.title ?? "—" },
    { key: "email", label: "Email", render: (c) => c.email ?? "—" },
    { key: "phone", label: "Phone", render: (c) => c.phone ?? "—" },
    {
      key: "flags",
      label: "",
      render: (c) => (
        <div className="flex gap-1.5">
          {c.isPrimary && <StatusBadge label="Primary" tone="success" />}
          {c.isEmergency && <StatusBadge label="Emergency" tone="danger" />}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-bold text-ink">{warehouse.name}</h2>
            {warehouse.warehouseCode && <span className="text-sm font-mono text-ink-muted">{warehouse.warehouseCode}</span>}
            <StatusBadge label={warehouse.status.replaceAll("_", " ")} tone={STATUS_TONE[warehouse.status] ?? "faint"} />
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            {warehouse.type ? WAREHOUSE_TYPE_LABELS[warehouse.type as keyof typeof WAREHOUSE_TYPE_LABELS] ?? warehouse.type : "Warehouse"}
            {location && ` · ${location}`}
          </p>
          {warehouse.description && <p className="mt-1 text-sm text-ink-faint">{warehouse.description}</p>}
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" render={<Link href={`/dashboard/warehouses/${id}/edit`} />} nativeButton={false}>
            Edit
          </Button>
          <CycleCountPanel warehouseId={id} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Location</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
            <p><span className="text-ink-muted">Address:</span> {[warehouse.address, warehouse.addressLine2].filter(Boolean).join(", ") || "—"}</p>
            <p><span className="text-ink-muted">City:</span> {warehouse.city ?? "—"}</p>
            <p><span className="text-ink-muted">State/Province:</span> {warehouse.stateProvince ?? "—"}</p>
            <p><span className="text-ink-muted">Postal code:</span> {warehouse.postalCode ?? "—"}</p>
            <p><span className="text-ink-muted">Country:</span> {warehouse.country ?? "—"}</p>
            <p><span className="text-ink-muted">Timezone:</span> {warehouse.timezone ?? "—"}</p>
            {(warehouse.latitude != null || warehouse.longitude != null) && (
              <p className="sm:col-span-2"><span className="text-ink-muted">Coordinates:</span> {warehouse.latitude ?? "—"}, {warehouse.longitude ?? "—"}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Capacity & storage</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
            <p><span className="text-ink-muted">Total capacity:</span> {warehouse.totalCapacity != null ? `${warehouse.totalCapacity} ${warehouse.capacityUnit ?? ""}` : "—"}</p>
            <p><span className="text-ink-muted">Floor area:</span> {warehouse.floorAreaSqm != null ? `${warehouse.floorAreaSqm} m²` : "—"}</p>
            <p><span className="text-ink-muted">Max weight:</span> {warehouse.maxWeightCapacityTonnes != null ? `${warehouse.maxWeightCapacityTonnes}t` : "—"}</p>
            <p><span className="text-ink-muted">Loading docks:</span> {warehouse.loadingDocks ?? "—"}</p>
            <p><span className="text-ink-muted">Storage locations:</span> {warehouse.storageLocations ?? "—"}</p>
            {warehouse.storageCapabilities.length > 0 && (
              <div className="sm:col-span-2 flex flex-wrap gap-1.5">
                {warehouse.storageCapabilities.map((c) => (
                  <StatusBadge key={c} label={STORAGE_CAPABILITY_LABELS[c as keyof typeof STORAGE_CAPABILITY_LABELS] ?? c} tone="faint" />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Operations</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
            <p><span className="text-ink-muted">Hours:</span> {warehouse.operatingHoursNote ?? "—"}</p>
            <p><span className="text-ink-muted">24/7 operations:</span> {warehouse.is24x7 ? "Yes" : "No"}</p>
            <p><span className="text-ink-muted">Receiving hours:</span> {warehouse.receivingHours ?? "—"}</p>
            <p><span className="text-ink-muted">Dispatch hours:</span> {warehouse.dispatchHours ?? "—"}</p>
            <p><span className="text-ink-muted">Appointment required:</span> {warehouse.appointmentRequired ? "Yes" : "No"}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Logistics & transport access</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {warehouse.transportAccess.length === 0 && warehouse.vehicleAccess.length === 0 && warehouse.loadingEquipment.length === 0 ? (
              <p className="text-ink-faint">Not configured.</p>
            ) : (
              <>
                {warehouse.transportAccess.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {warehouse.transportAccess.map((t) => (
                      <StatusBadge key={t} label={TRANSPORT_ACCESS_LABELS[t as keyof typeof TRANSPORT_ACCESS_LABELS] ?? t} tone="info" />
                    ))}
                  </div>
                )}
                {warehouse.vehicleAccess.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {warehouse.vehicleAccess.map((v) => (
                      <StatusBadge key={v} label={VEHICLE_ACCESS_LABELS[v as keyof typeof VEHICLE_ACCESS_LABELS] ?? v} tone="faint" />
                    ))}
                  </div>
                )}
                {warehouse.loadingEquipment.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {warehouse.loadingEquipment.map((e) => (
                      <StatusBadge key={e} label={LOADING_EQUIPMENT_LABELS[e as keyof typeof LOADING_EQUIPMENT_LABELS] ?? e} tone="faint" />
                    ))}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">International & compliance</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
            <div className="sm:col-span-2 flex flex-wrap gap-1.5">
              {warehouse.isBonded && <StatusBadge label="Bonded warehouse" tone="info" />}
              {warehouse.isCustomsControlled && <StatusBadge label="Customs controlled" tone="info" />}
              {warehouse.isFreeTradeZone && <StatusBadge label="Free trade zone" tone="info" />}
            </div>
            <p><span className="text-ink-muted">Customs reg. number:</span> {warehouse.customsRegistrationNumber ?? "—"}</p>
            <p><span className="text-ink-muted">Bond/license number:</span> {warehouse.bondLicenseNumber ?? "—"}</p>
            <p><span className="text-ink-muted">Nearest port:</span> {warehouse.nearestPort ?? "—"}</p>
            <p><span className="text-ink-muted">Nearest airport:</span> {warehouse.nearestAirport ?? "—"}</p>
            <p><span className="text-ink-muted">Nearest border crossing:</span> {warehouse.nearestBorderCrossing ?? "—"}</p>
            {warehouse.certifications.length > 0 && (
              <p className="sm:col-span-2"><span className="text-ink-muted">Certifications:</span> {warehouse.certifications.join(", ")}</p>
            )}
            {warehouse.securityFeatures.length > 0 && (
              <div className="sm:col-span-2 flex flex-wrap gap-1.5">
                {warehouse.securityFeatures.map((s) => (
                  <StatusBadge key={s} label={SECURITY_FEATURE_LABELS[s as keyof typeof SECURITY_FEATURE_LABELS] ?? s} tone="faint" />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Inventory configuration</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
            <p><span className="text-ink-muted">Allow negative inventory:</span> {warehouse.allowNegativeInventory ? "Yes" : "No"}</p>
            <p><span className="text-ink-muted">Bin locations:</span> {warehouse.enableBinLocations ? "Enabled" : "Disabled"}</p>
            <p><span className="text-ink-muted">Batch tracking:</span> {warehouse.enableBatchTracking ? "Enabled" : "Disabled"}</p>
            <p><span className="text-ink-muted">Serial tracking:</span> {warehouse.enableSerialTracking ? "Enabled" : "Disabled"}</p>
            <p><span className="text-ink-muted">Expiry tracking:</span> {warehouse.enableExpiryTracking ? "Enabled" : "Disabled"}</p>
            <p><span className="text-ink-muted">Cycle counting:</span> {warehouse.enableCycleCounting ? "Enabled" : "Disabled"}</p>
            <p><span className="text-ink-muted">Default reorder method:</span> {REORDER_METHOD_LABELS[warehouse.defaultReorderMethod as keyof typeof REORDER_METHOD_LABELS] ?? warehouse.defaultReorderMethod}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Contacts</CardTitle>
        </CardHeader>
        <CardContent>
          {warehouse.contacts.length === 0 ? (
            <p className="text-sm text-ink-faint">No contacts recorded.</p>
          ) : (
            <SheetTable columns={contactColumns} rows={warehouse.contacts} getRowKey={(c) => c.id} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Zones &amp; bins</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {warehouse.zones.map((zone) => (
            <div key={zone.id} className="flex items-center justify-between">
              <span className="text-ink">
                {zone.name} <span className="text-ink-faint capitalize">({zone.type})</span>
              </span>
              <span className="text-ink-muted">{zone.bins.map((b) => b.code).join(", ")}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Stock on hand</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {warehouse.stock.length === 0 ? (
            <p className="p-4 text-sm text-ink-faint">No stock recorded in this warehouse yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Qty</th>
                </tr>
              </thead>
              <tbody>
                {warehouse.stock.map((s) => (
                  <tr key={s.product!.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3 font-medium text-ink">{s.product!.sku}</td>
                    <td className="px-4 py-3 text-ink-muted">{s.product!.name}</td>
                    <td className="px-4 py-3 tabular-nums text-ink">
                      {s.qty} {s.product!.uom}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
