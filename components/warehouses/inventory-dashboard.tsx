"use client"

import { Suspense, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { PackagePlus, ArrowLeftRight, PackageCheck, Trash2, ArrowRight } from "lucide-react"

import { useInventorySummary, useStockReservations, useReleaseReservation } from "@/hooks/use-inventory"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
import { INVENTORY_STATUS_CONFIG } from "@/lib/status-config"
import { SheetTable, type SheetColumn } from "@/components/dashboard/sheet-table"
import { InventoryAdjustForm } from "@/components/warehouses/inventory-adjust-form"
import { InventoryTransferForm } from "@/components/warehouses/inventory-transfer-form"
import { ReserveStockForm } from "@/components/warehouses/reserve-stock-form"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { ErrorBoundary } from "@/components/error-boundary"
import type { InventorySummaryRow, InventoryByWarehouse, StockReservation } from "@/hooks/use-inventory"

function currency(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value)
}

function KpiTile({ label, value, tone }: { label: string; value: string | number; tone?: "success" | "warning" | "danger" | "info" }) {
  const toneClass = tone ? { success: "text-success", warning: "text-warning", danger: "text-danger", info: "text-info" }[tone] : "text-ink"
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">{label}</p>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${toneClass}`}>{value}</p>
    </div>
  )
}

function StockDistribution({ available, reserved, inTransit }: { available: number; reserved: number; inTransit: number }) {
  const total = available + reserved + inTransit
  const segments = [
    { label: "Available", value: available, colorClass: "bg-chart-1" },
    { label: "Reserved", value: reserved, colorClass: "bg-chart-2" },
    { label: "In transit", value: inTransit, colorClass: "bg-chart-3" },
  ]

  if (total === 0) {
    return <p className="text-sm text-ink-faint">No stock recorded yet.</p>
  }

  return (
    <div className="space-y-4">
      <div className="flex h-4 w-full gap-0.5 overflow-hidden rounded-full bg-muted">
        {segments.map((s) =>
          s.value > 0 ? (
            <div
              key={s.label}
              className={`${s.colorClass} h-full rounded-full`}
              style={{ width: `${(s.value / total) * 100}%` }}
              title={`${s.label}: ${s.value}`}
            />
          ) : null
        )}
      </div>
      <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center gap-2">
            <span className={`size-2.5 rounded-full ${s.colorClass}`} />
            <span className="text-ink-muted">{s.label}</span>
            <span className="font-semibold tabular-nums text-ink">{s.value.toLocaleString()}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function QuickActions() {
  const [openSheet, setOpenSheet] = useState<"adjust" | "transfer" | "reserve" | null>(null)

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setOpenSheet("adjust")}>
          <PackagePlus className="size-4" /> Receive / adjust
        </Button>
        <Button variant="outline" size="sm" onClick={() => setOpenSheet("transfer")}>
          <ArrowLeftRight className="size-4" /> Transfer stock
        </Button>
        <Button variant="outline" size="sm" onClick={() => setOpenSheet("reserve")}>
          <PackageCheck className="size-4" /> Reserve stock
        </Button>
      </div>

      <Sheet open={openSheet === "adjust"} onOpenChange={(open) => !open && setOpenSheet(null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Receive / adjust inventory</SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-4">
            <InventoryAdjustForm onDone={() => setOpenSheet(null)} />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={openSheet === "transfer"} onOpenChange={(open) => !open && setOpenSheet(null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Transfer between warehouses</SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-4">
            <InventoryTransferForm onDone={() => setOpenSheet(null)} />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={openSheet === "reserve"} onOpenChange={(open) => !open && setOpenSheet(null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Reserve stock</SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-4">
            <ReserveStockForm onDone={() => setOpenSheet(null)} />
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}

function ReservationsPanel() {
  const { data } = useStockReservations()
  const releaseMutation = useReleaseReservation()

  async function handleRelease(id: string) {
    try {
      await releaseMutation.mutateAsync(id)
      toast.success("Reservation released")
    } catch {
      toast.error("Couldn't release reservation")
    }
  }

  if (data.reservations.length === 0) {
    return <p className="text-sm text-ink-faint">No active reservations.</p>
  }

  const columns: SheetColumn<StockReservation>[] = [
    { key: "product", label: "Product", render: (r) => `${r.product.sku} — ${r.product.name}` },
    { key: "warehouse", label: "Warehouse", render: (r) => r.warehouse.name },
    { key: "qty", label: "Qty", align: "right", render: (r) => Number(r.qty).toLocaleString() },
    { key: "reason", label: "Reason", render: (r) => r.reason ?? "—" },
    {
      key: "actions",
      label: "",
      render: (r) => (
        <Button size="icon-sm" variant="ghost" onClick={() => handleRelease(r.id)} disabled={releaseMutation.isPending}>
          <Trash2 className="size-4 text-danger" />
        </Button>
      ),
    },
  ]

  return <SheetTable columns={columns} rows={data.reservations} getRowKey={(r) => r.id} />
}

export function InventoryDashboard() {
  const { data } = useInventorySummary()
  const { totals } = data

  const warehouseColumns: SheetColumn<InventoryByWarehouse>[] = [
    { key: "name", label: "Warehouse" },
    { key: "country", label: "Country", render: (w) => w.country ?? "—" },
    { key: "onHand", label: "On hand", align: "right", render: (w) => w.onHand.toLocaleString() },
    { key: "reserved", label: "Reserved", align: "right", render: (w) => w.reserved.toLocaleString() },
    { key: "available", label: "Available", align: "right", render: (w) => w.available.toLocaleString() },
  ]

  const productColumns: SheetColumn<InventorySummaryRow>[] = [
    { key: "sku", label: "SKU" },
    { key: "name", label: "Name" },
    { key: "onHand", label: "On hand", align: "right", render: (r) => `${r.onHand.toLocaleString()} ${r.uom}` },
    { key: "reserved", label: "Reserved", align: "right", render: (r) => r.reserved.toLocaleString() },
    { key: "available", label: "Available", align: "right", render: (r) => r.available.toLocaleString() },
    { key: "inTransit", label: "In transit", align: "right", render: (r) => r.inTransit.toLocaleString() },
    { key: "reorderPoint", label: "Reorder point", align: "right", render: (r) => r.reorderPoint ?? "—" },
    { key: "value", label: "Value", align: "right", render: (r) => (r.value != null ? currency(r.value) : "—") },
    {
      key: "status",
      label: "Status",
      render: (r) => {
        const config = INVENTORY_STATUS_CONFIG[r.status]
        return <StatusBadge label={config.label} tone={config.tone} />
      },
    },
  ]

  return (
    <div className="space-y-6">
      <p className="text-sm text-ink-muted">Global visibility across all warehouses, suppliers and shipments.</p>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <KpiTile label="Total inventory value" value={currency(totals.totalValue)} />
        <KpiTile label="Available stock" value={totals.totalAvailable.toLocaleString()} tone="success" />
        <KpiTile label="Reserved stock" value={totals.totalReserved.toLocaleString()} tone="info" />
        <KpiTile label="In transit" value={totals.totalInTransit.toLocaleString()} />
        <KpiTile label="Total SKUs" value={totals.totalSkus} />
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <KpiTile label="Out of stock" value={totals.outOfStock} tone="danger" />
        <KpiTile label="Low stock" value={totals.lowStock} tone="warning" />
        <KpiTile label="Overstock" value={totals.overstock} tone="info" />
        <KpiTile label="Delayed shipments" value={totals.delayedShipments} tone={totals.delayedShipments > 0 ? "danger" : undefined} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Stock distribution</CardTitle>
            <CardDescription>Available vs. reserved vs. in transit, across all warehouses</CardDescription>
          </CardHeader>
          <CardContent>
            <StockDistribution available={totals.totalAvailable} reserved={totals.totalReserved} inTransit={totals.totalInTransit} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Alerts & recommendations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {totals.outOfStock === 0 && totals.lowStock === 0 && totals.delayedShipments === 0 && data.imbalances.length === 0 ? (
              <p className="text-sm text-ink-faint">No issues detected — inventory looks healthy.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {totals.outOfStock > 0 && (
                  <li className="flex items-center gap-2">
                    <StatusBadge label="Out of stock" tone="danger" />
                    <span className="text-ink">{totals.outOfStock} SKU(s) need restocking</span>
                  </li>
                )}
                {totals.lowStock > 0 && (
                  <li className="flex items-center gap-2">
                    <StatusBadge label="Low stock" tone="warning" />
                    <span className="text-ink">{totals.lowStock} SKU(s) at or below reorder point</span>
                  </li>
                )}
                {totals.delayedShipments > 0 && (
                  <li className="flex items-center gap-2">
                    <StatusBadge label="Delayed" tone="danger" />
                    <Link href="/dashboard/logistics/shipments" className="text-ink hover:text-brand hover:underline">
                      {totals.delayedShipments} shipment(s) past ETA
                    </Link>
                  </li>
                )}
                {data.imbalances.slice(0, 5).map((im, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <ArrowRight className="mt-0.5 size-3.5 shrink-0 text-ink-faint" />
                    <span className="text-ink-muted">
                      <strong className="text-ink">{im.sku}</strong> is low overall, but {im.warehouseName} still holds {im.qty} unit(s) —
                      consider a transfer.
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Quick actions</CardTitle>
        </CardHeader>
        <CardContent>
          <QuickActions />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Inventory by warehouse</CardTitle>
        </CardHeader>
        <CardContent>
          <SheetTable columns={warehouseColumns} rows={data.byWarehouse} getRowKey={(w) => w.warehouseId} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Active reservations</CardTitle>
        </CardHeader>
        <CardContent>
          <ErrorBoundary>
            <Suspense fallback={<Skeleton className="h-24 w-full" />}>
              <ReservationsPanel />
            </Suspense>
          </ErrorBoundary>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Stock by product</CardTitle>
        </CardHeader>
        <CardContent>
          <SheetTable columns={productColumns} rows={data.rows} getRowKey={(r) => r.productId} />
        </CardContent>
      </Card>
    </div>
  )
}
