"use client"

import { Suspense, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { AlertTriangle, CheckCircle2, Pencil } from "lucide-react"

import { useEquipmentDetail, useStartDowntime, useEndDowntime, useEquipmentAvailability } from "@/hooks/use-maintenance"
import { useEquipmentInspections } from "@/hooks/use-equipment-inspections"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { StatusBadge } from "@/components/status-badge"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { EquipmentForm } from "@/components/maintenance/equipment-form"
import { EquipmentInspectionForm } from "@/components/maintenance/equipment-inspection-form"
import { EQUIPMENT_STATUS_CONFIG, WORK_ORDER_STATUS_CONFIG, EQUIPMENT_CRITICALITY_CONFIG } from "@/lib/status-config"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"

const CONDITION_TONE: Record<string, "success" | "info" | "warning" | "danger"> = {
  EXCELLENT: "success",
  GOOD: "success",
  FAIR: "info",
  POOR: "warning",
  CRITICAL: "danger",
}

function InspectionsTab({ equipmentId }: { equipmentId: string }) {
  const { data } = useEquipmentInspections(equipmentId)
  const [showForm, setShowForm] = useState(false)

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        {!showForm && (
          <Button size="sm" variant="outline" onClick={() => setShowForm(true)}>
            Record inspection
          </Button>
        )}
      </div>
      {showForm && <EquipmentInspectionForm equipmentId={equipmentId} onDone={() => setShowForm(false)} />}
      <Card>
        <CardContent className="space-y-3 pt-6 text-sm">
          {data.inspections.length === 0 ? (
            <p className="text-ink-faint">No inspections recorded yet.</p>
          ) : (
            data.inspections.map((insp) => (
              <div key={insp.id} className="flex items-center justify-between border-b border-border pb-2 last:border-0">
                <div>
                  <StatusBadge label={insp.condition} tone={CONDITION_TONE[insp.condition] ?? "faint"} />
                  {insp.notes && <p className="mt-1 text-xs text-ink-muted">{insp.notes}</p>}
                </div>
                <div className="text-right text-xs text-ink-faint">
                  <p>{insp.inspectedBy.name}</p>
                  <p>{new Date(insp.createdAt).toLocaleDateString()}</p>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function AvailabilityCard({ equipmentId }: { equipmentId: string }) {
  const { data } = useEquipmentAvailability(equipmentId)
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Availability (last {data.periodDays}d)</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{data.availabilityPercent}%</p>
      <p className="text-xs text-ink-faint">{data.downtimeHours.toFixed(1)}h downtime</p>
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-border py-2 text-sm last:border-0">
      <span className="text-ink-muted">{label}</span>
      <span className="font-medium text-ink">{value ?? "—"}</span>
    </div>
  )
}

export function EquipmentDetail({ id }: { id: string }) {
  const { data: equipment } = useEquipmentDetail(id)
  const startDowntime = useStartDowntime()
  const endDowntime = useEndDowntime()
  const [reason, setReason] = useState("")
  const [isEditing, setIsEditing] = useState(false)

  const config = EQUIPMENT_STATUS_CONFIG[equipment.status] ?? { label: equipment.status, tone: "faint" as const }
  const criticalityConfig = EQUIPMENT_CRITICALITY_CONFIG[equipment.criticality] ?? { label: equipment.criticality, tone: "faint" as const }
  const openDowntime = equipment.downtimeLogs.find((l) => !l.endedAt)

  const completedOrders = equipment.workOrders.filter((wo) => wo.status === "COMPLETED")
  const allPartsUsed = equipment.workOrders.flatMap((wo) => wo.partsUsed.map((p) => ({ ...p, workOrderId: wo.id })))
  const totalPartsCost = allPartsUsed.reduce((sum, p) => sum + Number(p.qtyUsed) * Number(p.product.cost ?? 0), 0)
  const totalLaborCost = equipment.workOrders.reduce((sum, wo) => sum + wo.laborEntries.reduce((s, e) => s + Number(e.laborCost ?? 0), 0), 0)
  const totalVendorCost = equipment.workOrders.reduce((sum, wo) => sum + Number(wo.vendorCost ?? 0) + Number(wo.otherCost ?? 0), 0)
  const totalMaintenanceCost = totalPartsCost + totalLaborCost + totalVendorCost

  async function handleStartDowntime() {
    try {
      await startDowntime.mutateAsync({ equipmentId: id, reason })
      setReason("")
      toast.success("Downtime logged")
    } catch {
      toast.error("Couldn't log downtime")
    }
  }

  async function handleEndDowntime() {
    if (!openDowntime) return
    try {
      await endDowntime.mutateAsync(openDowntime.id)
      toast.success("Downtime ended")
    } catch {
      toast.error("Couldn't end downtime")
    }
  }

  if (isEditing) {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-ink">Edit equipment</h2>
        <EquipmentForm equipment={equipment} onDone={() => setIsEditing(false)} />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-ink">{equipment.name}</h2>
            <StatusBadge label={config.label} tone={config.tone} />
            <StatusBadge label={`${criticalityConfig.label} criticality`} tone={criticalityConfig.tone} />
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            {equipment.assetNumber ?? "No asset number"} · {equipment.location ?? equipment.workCenter?.name ?? "No location set"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setIsEditing(true)}>
            <Pencil className="size-4" /> Edit
          </Button>
          {openDowntime ? (
            <Button size="sm" variant="outline" onClick={handleEndDowntime} disabled={endDowntime.isPending}>
              <CheckCircle2 className="size-4" /> Mark operational
            </Button>
          ) : (
            <div className="flex gap-2">
              <Input placeholder="Downtime reason" value={reason} onChange={(e) => setReason(e.target.value)} className="w-48" />
              <Button size="sm" variant="destructive" onClick={handleStartDowntime} disabled={startDowntime.isPending}>
                <AlertTriangle className="size-4" /> Log downtime
              </Button>
            </div>
          )}
        </div>
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="work-orders">Work Orders ({equipment.workOrders.length})</TabsTrigger>
          <TabsTrigger value="history">Maintenance History</TabsTrigger>
          <TabsTrigger value="parts">Spare Parts Used</TabsTrigger>
          <TabsTrigger value="costs">Costs</TabsTrigger>
          <TabsTrigger value="inspections">Inspections</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6 pt-4">
          <ErrorBoundary>
            <Suspense fallback={<Skeleton className="h-20 w-40" />}>
              <AvailabilityCard equipmentId={id} />
            </Suspense>
          </ErrorBoundary>

          <div className="grid gap-6 sm:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Asset information</CardTitle>
              </CardHeader>
              <CardContent>
                <InfoRow label="Category" value={equipment.category} />
                <InfoRow label="Manufacturer" value={equipment.manufacturer} />
                <InfoRow label="Model" value={equipment.model} />
                <InfoRow label="Serial number" value={equipment.serialNumber} />
                <InfoRow label="Work center" value={equipment.workCenter?.name} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Lifecycle</CardTitle>
              </CardHeader>
              <CardContent>
                <InfoRow label="Purchase date" value={equipment.purchaseDate && new Date(equipment.purchaseDate).toLocaleDateString()} />
                <InfoRow label="Installation date" value={equipment.installationDate && new Date(equipment.installationDate).toLocaleDateString()} />
                <InfoRow label="Warranty expiry" value={equipment.warrantyExpiry && new Date(equipment.warrantyExpiry).toLocaleDateString()} />
                <InfoRow label="Purchase cost" value={equipment.purchaseCost && `$${Number(equipment.purchaseCost).toFixed(2)}`} />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Downtime history</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {equipment.downtimeLogs.length === 0 ? (
                <p className="text-ink-faint">No downtime recorded.</p>
              ) : (
                equipment.downtimeLogs.map((log) => (
                  <div key={log.id} className="flex items-center justify-between">
                    <span className="text-ink">{log.reason ?? "No reason given"}</span>
                    <span className="text-xs text-ink-muted">
                      {new Date(log.startedAt).toLocaleString()} {log.endedAt ? `→ ${new Date(log.endedAt).toLocaleString()}` : "(ongoing)"}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="work-orders" className="pt-4">
          <Card>
            <CardContent className="space-y-2 pt-6 text-sm">
              {equipment.workOrders.length === 0 ? (
                <p className="text-ink-faint">No work orders yet.</p>
              ) : (
                equipment.workOrders.map((wo) => {
                  const woConfig = WORK_ORDER_STATUS_CONFIG[wo.status] ?? { label: wo.status, tone: "faint" as const }
                  return (
                    <Link
                      key={wo.id}
                      href={`/dashboard/maintenance/work-orders/${wo.id}`}
                      className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-muted"
                    >
                      <span className="text-ink">
                        {wo.workOrderNumber ?? wo.type} {wo.title && `— ${wo.title}`} {wo.technician && `(${wo.technician.name})`}
                      </span>
                      <StatusBadge label={woConfig.label} tone={woConfig.tone} />
                    </Link>
                  )
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="pt-4">
          <Card>
            <CardContent className="space-y-3 pt-6 text-sm">
              {completedOrders.length === 0 ? (
                <p className="text-ink-faint">No completed maintenance yet.</p>
              ) : (
                completedOrders.map((wo) => (
                  <div key={wo.id} className="border-b border-border pb-3 last:border-0">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-ink">
                        {wo.workOrderNumber ?? wo.type} {wo.title && `— ${wo.title}`}
                      </span>
                      <span className="text-xs text-ink-muted">{wo.completedAt && new Date(wo.completedAt).toLocaleDateString()}</span>
                    </div>
                    {wo.technician && <p className="text-xs text-ink-muted">Technician: {wo.technician.name}</p>}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="parts" className="pt-4">
          <Card>
            <CardContent className="space-y-2 pt-6 text-sm">
              {allPartsUsed.length === 0 ? (
                <p className="text-ink-faint">No spare parts recorded against this equipment yet.</p>
              ) : (
                allPartsUsed.map((p) => (
                  <div key={p.id} className="flex items-center justify-between">
                    <span className="text-ink">
                      {p.product.name} <span className="text-ink-faint">({p.product.sku})</span>
                    </span>
                    <span className="tabular-nums text-ink-muted">
                      {Number(p.qtyUsed)} &times; ${Number(p.product.cost ?? 0).toFixed(2)}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="costs" className="pt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Total lifetime maintenance cost</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-2xl font-bold tabular-nums text-ink">${totalMaintenanceCost.toFixed(2)}</p>
              <div className="grid grid-cols-3 gap-3 pt-2 text-sm">
                <div>
                  <p className="text-xs text-ink-faint">Parts</p>
                  <p className="tabular-nums text-ink">${totalPartsCost.toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-xs text-ink-faint">Labor</p>
                  <p className="tabular-nums text-ink">${totalLaborCost.toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-xs text-ink-faint">Vendor + other</p>
                  <p className="tabular-nums text-ink">${totalVendorCost.toFixed(2)}</p>
                </div>
              </div>
              <p className="mt-1 text-xs text-ink-faint">Across {equipment.workOrders.length} work order(s).</p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="inspections" className="pt-4">
          <ErrorBoundary>
            <Suspense fallback={<Skeleton className="h-40 w-full" />}>
              <InspectionsTab equipmentId={id} />
            </Suspense>
          </ErrorBoundary>
        </TabsContent>
      </Tabs>
    </div>
  )
}
