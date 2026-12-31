"use client"

import { Suspense, useState } from "react"
import { toast } from "sonner"

import {
  useProductionOrder,
  useReleaseProductionOrder,
  useIssueMaterials,
  useCompleteProductionOrder,
  useStartOperation,
  useCompleteOperation,
  useProductionOrderCost,
  type ProductionOrderOperation,
} from "@/hooks/use-manufacturing"
import { useReserveStock } from "@/hooks/use-inventory"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { StatusBadge } from "@/components/status-badge"
import type { StatusTone } from "@/components/status-badge"
import { PRODUCTION_ORDER_STATUS_CONFIG } from "@/lib/status-config"
import { QUALITY_STATUSES } from "@/lib/validations/manufacturing"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { MaterialAvailability } from "@/components/manufacturing/material-availability"
import { ErrorBoundary } from "@/components/error-boundary"
import { Skeleton } from "@/components/ui/skeleton"

const PRIORITY_TONE: Record<string, StatusTone> = { LOW: "faint", NORMAL: "info", HIGH: "warning", URGENT: "danger" }
const EQUIPMENT_STATUS_TONE: Record<string, StatusTone> = {
  OPERATIONAL: "success",
  DOWN: "danger",
  MAINTENANCE: "warning",
  SCHEDULED_MAINTENANCE: "warning",
  RETIRED: "faint",
}
const OPERATION_STATUS_TONE: Record<string, StatusTone> = { PENDING: "faint", IN_PROGRESS: "info", DONE: "success" }
const QUALITY_STATUS_TONE: Record<string, StatusTone> = { PENDING: "faint", PASS: "success", FAIL: "danger" }

function currency(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(value)
}

function CompleteOperationSheet({
  operation,
  productionOrderId,
  onDone,
}: {
  operation: ProductionOrderOperation
  productionOrderId: string
  onDone: () => void
}) {
  const [actualMinutes, setActualMinutes] = useState(operation.standardMinutes?.toString() ?? "")
  const [setupMinutes, setSetupMinutes] = useState("")
  const [downtimeMinutes, setDowntimeMinutes] = useState("")
  const [qualityStatus, setQualityStatus] = useState<(typeof QUALITY_STATUSES)[number]>("PASS")
  const [qualityNotes, setQualityNotes] = useState("")
  const completeMutation = useCompleteOperation(productionOrderId)

  async function handleSubmit() {
    try {
      await completeMutation.mutateAsync({
        operationId: operation.id,
        data: {
          actualMinutes: actualMinutes ? Number(actualMinutes) : undefined,
          setupMinutes: setupMinutes ? Number(setupMinutes) : undefined,
          downtimeMinutes: downtimeMinutes ? Number(downtimeMinutes) : undefined,
          qualityStatus: operation.qualityInspectionRequired ? qualityStatus : undefined,
          qualityNotes: qualityNotes || undefined,
        },
      })
      toast.success(qualityStatus === "FAIL" ? "Operation marked failed" : "Operation completed")
      onDone()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't complete operation")
    }
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">Actual minutes</label>
          <Input type="number" value={actualMinutes} onChange={(e) => setActualMinutes(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">Setup minutes</label>
          <Input type="number" value={setupMinutes} onChange={(e) => setSetupMinutes(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">Downtime minutes</label>
          <Input type="number" value={downtimeMinutes} onChange={(e) => setDowntimeMinutes(e.target.value)} />
        </div>
      </div>
      {operation.qualityInspectionRequired && (
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">Quality inspection result</label>
          <Select value={qualityStatus} onValueChange={(v) => v && setQualityStatus(v as (typeof QUALITY_STATUSES)[number])}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="PASS">Pass</SelectItem>
              <SelectItem value="FAIL">Fail</SelectItem>
            </SelectContent>
          </Select>
          <Textarea placeholder="Inspection notes" value={qualityNotes} onChange={(e) => setQualityNotes(e.target.value)} className="mt-2" />
          {qualityStatus === "FAIL" && (
            <p className="mt-1 text-xs text-danger">This operation will be recorded as failed and cannot be marked done until it passes.</p>
          )}
        </div>
      )}
      <Button type="button" onClick={handleSubmit} disabled={completeMutation.isPending} className="w-full">
        {qualityStatus === "FAIL" ? "Record failed inspection" : "Complete operation"}
      </Button>
    </div>
  )
}

function CompleteOrderSheet({ orderId, orderQty, onDone }: { orderId: string; orderQty: number; onDone: () => void }) {
  const [scrapQty, setScrapQty] = useState("0")
  const [finishedGoodsBatchNumber, setFinishedGoodsBatchNumber] = useState("")
  const [finishedGoodsLotNumber, setFinishedGoodsLotNumber] = useState("")
  const [serialNumberRangeStart, setSerialNumberRangeStart] = useState("")
  const [serialNumberRangeEnd, setSerialNumberRangeEnd] = useState("")
  const [manufacturingDate, setManufacturingDate] = useState("")
  const [expiryDate, setExpiryDate] = useState("")
  const completeMutation = useCompleteProductionOrder(orderId)

  async function handleSubmit() {
    try {
      await completeMutation.mutateAsync({
        scrapQty: Number(scrapQty) || 0,
        finishedGoodsBatchNumber: finishedGoodsBatchNumber || undefined,
        finishedGoodsLotNumber: finishedGoodsLotNumber || undefined,
        serialNumberRangeStart: serialNumberRangeStart || undefined,
        serialNumberRangeEnd: serialNumberRangeEnd || undefined,
        manufacturingDate: manufacturingDate || undefined,
        expiryDate: expiryDate || undefined,
      })
      toast.success("Order completed — finished-good inventory credited")
      onDone()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't complete order")
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">Scrap qty (out of {orderQty})</label>
        <Input type="number" value={scrapQty} onChange={(e) => setScrapQty(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">Batch number</label>
          <Input value={finishedGoodsBatchNumber} onChange={(e) => setFinishedGoodsBatchNumber(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">Lot number</label>
          <Input value={finishedGoodsLotNumber} onChange={(e) => setFinishedGoodsLotNumber(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">Serial range start</label>
          <Input value={serialNumberRangeStart} onChange={(e) => setSerialNumberRangeStart(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">Serial range end</label>
          <Input value={serialNumberRangeEnd} onChange={(e) => setSerialNumberRangeEnd(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">Manufacturing date</label>
          <Input type="date" value={manufacturingDate} onChange={(e) => setManufacturingDate(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">Expiry date (if applicable)</label>
          <Input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
        </div>
      </div>
      <Button type="button" onClick={handleSubmit} disabled={completeMutation.isPending} className="w-full">
        {completeMutation.isPending ? "Completing..." : "Complete order"}
      </Button>
    </div>
  )
}

function ProductionOrderCosting({ id }: { id: string }) {
  const { data: cost } = useProductionOrderCost(id)
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Estimated</p>
        <div className="space-y-1 text-sm">
          <div className="flex justify-between"><span className="text-ink-muted">Materials</span><span className="tabular-nums text-ink">{currency(cost.estimated.materialCost)}</span></div>
          <div className="flex justify-between"><span className="text-ink-muted">Labor</span><span className="tabular-nums text-ink">{currency(cost.estimated.laborCost)}</span></div>
          <div className="flex justify-between"><span className="text-ink-muted">Machine</span><span className="tabular-nums text-ink">{currency(cost.estimated.machineCost)}</span></div>
          <div className="flex justify-between border-t border-border pt-1 font-semibold"><span className="text-ink">Total</span><span className="tabular-nums text-ink">{currency(cost.estimated.total)}</span></div>
        </div>
      </div>
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Actual</p>
        {cost.actual ? (
          <div className="space-y-1 text-sm">
            <div className="flex justify-between"><span className="text-ink-muted">Materials</span><span className="tabular-nums text-ink">{currency(cost.actual.materialCost)}</span></div>
            <div className="flex justify-between"><span className="text-ink-muted">Labor</span><span className="tabular-nums text-ink">{currency(cost.actual.laborCost)}</span></div>
            <div className="flex justify-between"><span className="text-ink-muted">Machine</span><span className="tabular-nums text-ink">{currency(cost.actual.machineCost)}</span></div>
            <div className="flex justify-between border-t border-border pt-1 font-semibold"><span className="text-ink">Total</span><span className="tabular-nums text-ink">{currency(cost.actual.total)}</span></div>
            {cost.variance != null && (
              <div className="flex justify-between pt-1">
                <span className="text-ink-muted">Variance</span>
                <span className={`tabular-nums font-semibold ${cost.variance > 0 ? "text-danger" : "text-success"}`}>
                  {cost.variance > 0 ? "+" : ""}
                  {currency(cost.variance)}
                </span>
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-ink-faint">No materials issued or operations logged yet.</p>
        )}
      </div>
      <p className="text-xs text-ink-faint sm:col-span-2">
        No overhead allocation — this app has no overhead-rate concept, so overhead is always $0 rather than an invented number.
      </p>
    </div>
  )
}

export function ProductionOrderDetail({ id }: { id: string }) {
  const { data: order } = useProductionOrder(id)
  const releaseMutation = useReleaseProductionOrder(id)
  const issueMutation = useIssueMaterials(id)
  const reserveMutation = useReserveStock()
  const startOperationMutation = useStartOperation(id)
  const [isReserving, setIsReserving] = useState(false)
  const [completingOperation, setCompletingOperation] = useState<ProductionOrderOperation | null>(null)
  const [showCompleteOrder, setShowCompleteOrder] = useState(false)

  const config = PRODUCTION_ORDER_STATUS_CONFIG[order.status] ?? { label: order.status, tone: "faint" as const }

  async function handleRelease() {
    try {
      await releaseMutation.mutateAsync()
      toast.success("Order released")
    } catch {
      toast.error("Couldn't release order")
    }
  }

  async function handleIssue() {
    try {
      await issueMutation.mutateAsync(undefined)
      toast.success("Materials issued — component inventory decremented")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't issue materials")
    }
  }

  async function handleReserveMaterials() {
    setIsReserving(true)
    try {
      for (const component of order.bom.components) {
        const qtyNeeded = Number(component.qtyPer) * Number(order.qty)
        await reserveMutation.mutateAsync({
          productId: component.componentProductId,
          warehouseId: order.warehouse.id,
          qty: qtyNeeded,
          reason: `Production order ${order.orderNumber ?? order.id}`,
        })
      }
      toast.success("Materials reserved — see Inventory Control Tower for details")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't reserve materials — check availability first")
    } finally {
      setIsReserving(false)
    }
  }

  async function handleStartOperation(operationId: string) {
    try {
      await startOperationMutation.mutateAsync(operationId)
      toast.success("Operation started")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't start operation")
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-bold text-ink">{order.product.name}</h2>
            {order.orderNumber && <span className="text-sm font-mono text-ink-muted">{order.orderNumber}</span>}
            <StatusBadge label={config.label} tone={config.tone} />
            <StatusBadge label={order.priority} tone={PRIORITY_TONE[order.priority] ?? "faint"} />
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            {order.qty} {order.product.uom} · {order.productionType.replaceAll("_", " ")} · Production warehouse: {order.warehouse.name}
            {order.finishedGoodsWarehouse && ` · Finished goods: ${order.finishedGoodsWarehouse.name}`}
            {order.routing && ` · Routing: ${order.routing.name}`}
          </p>
          {(order.plannedStartDate || order.plannedCompletionDate || order.customerDeliveryDate) && (
            <p className="mt-1 text-sm text-ink-faint">
              {order.plannedStartDate && `Start: ${new Date(order.plannedStartDate).toLocaleDateString()}`}
              {order.plannedCompletionDate && ` · Completion: ${new Date(order.plannedCompletionDate).toLocaleDateString()}`}
              {order.customerDeliveryDate && ` · Customer delivery: ${new Date(order.customerDeliveryDate).toLocaleDateString()}`}
            </p>
          )}
          {order.status === "COMPLETED" && (order.finishedGoodsBatchNumber || order.finishedGoodsLotNumber || order.manufacturingDate) && (
            <p className="mt-1 text-sm text-ink-faint">
              {order.finishedGoodsBatchNumber && `Batch: ${order.finishedGoodsBatchNumber}`}
              {order.finishedGoodsLotNumber && ` · Lot: ${order.finishedGoodsLotNumber}`}
              {(order.serialNumberRangeStart || order.serialNumberRangeEnd) &&
                ` · Serials: ${order.serialNumberRangeStart ?? "?"}–${order.serialNumberRangeEnd ?? "?"}`}
              {order.manufacturingDate && ` · Manufactured: ${new Date(order.manufacturingDate).toLocaleDateString()}`}
              {order.expiryDate && ` · Expires: ${new Date(order.expiryDate).toLocaleDateString()}`}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(order.status === "DRAFT" || order.status === "RELEASED") && (
            <Button size="sm" variant="outline" onClick={handleReserveMaterials} disabled={isReserving}>
              {isReserving ? "Reserving..." : "Reserve materials"}
            </Button>
          )}
          {order.status === "DRAFT" && (
            <Button size="sm" onClick={handleRelease} disabled={releaseMutation.isPending}>
              Release
            </Button>
          )}
          {order.status === "RELEASED" && (
            <Button size="sm" onClick={handleIssue} disabled={issueMutation.isPending}>
              {issueMutation.isPending ? "Issuing..." : "Issue materials"}
            </Button>
          )}
          {order.status === "IN_PROGRESS" && (
            <Button size="sm" onClick={() => setShowCompleteOrder(true)}>
              Complete order
            </Button>
          )}
        </div>
      </div>

      {(order.status === "DRAFT" || order.status === "RELEASED") && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Material availability</CardTitle>
          </CardHeader>
          <CardContent>
            <ErrorBoundary>
              <Suspense fallback={<Skeleton className="h-32 w-full" />}>
                <MaterialAvailability orderId={id} />
              </Suspense>
            </ErrorBoundary>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Production costing</CardTitle>
        </CardHeader>
        <CardContent>
          <ErrorBoundary>
            <Suspense fallback={<Skeleton className="h-24 w-full" />}>
              <ProductionOrderCosting id={id} />
            </Suspense>
          </ErrorBoundary>
        </CardContent>
      </Card>

      {order.operations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Production operations</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Operation</th>
                  <th className="px-4 py-3">Work center</th>
                  <th className="px-4 py-3">Equipment status</th>
                  <th className="px-4 py-3">Planned / actual</th>
                  <th className="px-4 py-3">Quality</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {order.operations.map((op) => (
                  <tr key={op.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3 text-ink-muted">{op.stepOrder}</td>
                    <td className="px-4 py-3 text-ink">{op.description ?? "—"}</td>
                    <td className="px-4 py-3 text-ink-muted">{op.workCenter.name}</td>
                    <td className="px-4 py-3">
                      {op.workCenter.equipment.length === 0 ? (
                        <span className="text-ink-faint">No equipment linked</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {op.workCenter.equipment.map((e) => (
                            <StatusBadge key={e.id} label={`${e.name}: ${e.status.replaceAll("_", " ")}`} tone={EQUIPMENT_STATUS_TONE[e.status] ?? "faint"} />
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-ink-muted">
                      {op.standardMinutes != null ? `${op.standardMinutes} min` : "—"}
                      {op.actualMinutes != null && ` / ${op.actualMinutes} min actual`}
                    </td>
                    <td className="px-4 py-3">
                      {op.qualityInspectionRequired ? (
                        <StatusBadge label={op.qualityStatus ?? "Required"} tone={QUALITY_STATUS_TONE[op.qualityStatus ?? "PENDING"] ?? "warning"} />
                      ) : (
                        <span className="text-ink-faint">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge label={op.status.replaceAll("_", " ")} tone={OPERATION_STATUS_TONE[op.status] ?? "faint"} />
                    </td>
                    <td className="px-4 py-3">
                      {op.status === "PENDING" && (
                        <Button size="sm" variant="outline" onClick={() => handleStartOperation(op.id)} disabled={startOperationMutation.isPending}>
                          Start
                        </Button>
                      )}
                      {op.status === "IN_PROGRESS" && (
                        <Button size="sm" variant="outline" onClick={() => setCompletingOperation(op)}>
                          Complete
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {order.bom.byProducts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">By-products</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            {order.bom.byProducts.map((bp) => (
              <div key={bp.productId} className="flex justify-between">
                <span className="text-ink">
                  {bp.product.name} {bp.description && <span className="text-ink-faint">({bp.description})</span>}
                </span>
                <span className="text-ink-muted">{Number(bp.qtyPer) * Number(order.qty)} total</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {order.materialIssues.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Materials issued</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            {order.materialIssues.map((mi) => (
              <div key={mi.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-ink">{mi.componentProduct.name}</span>
                <span className="text-ink-muted">
                  {mi.qtyIssued}
                  {Number(mi.scrapQty) > 0 && ` (${mi.scrapQty} scrapped${mi.scrapReason ? `: ${mi.scrapReason}` : ""})`}
                  {mi.lotNumber && ` · Lot ${mi.lotNumber}`}
                  {mi.batchNumber && ` · Batch ${mi.batchNumber}`}
                  {mi.serialNumber && ` · Serial ${mi.serialNumber}`}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Sheet open={!!completingOperation} onOpenChange={(open) => !open && setCompletingOperation(null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Complete operation: {completingOperation?.description ?? ""}</SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-4">
            {completingOperation && (
              <CompleteOperationSheet operation={completingOperation} productionOrderId={id} onDone={() => setCompletingOperation(null)} />
            )}
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={showCompleteOrder} onOpenChange={setShowCompleteOrder}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Complete production order</SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-4">
            <CompleteOrderSheet orderId={id} orderQty={Number(order.qty)} onDone={() => setShowCompleteOrder(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
