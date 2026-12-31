"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ExportButtons } from "@/components/export-buttons"
import {
  useSpendByCategoryReport,
  useInventoryTurnoverReport,
  useSupplierPerformanceReport,
  useLogisticsCostReport,
  useMaintenanceCostReport,
} from "@/hooks/use-reports"

function Table({ headers, rows }: { headers: string[]; rows: (string | number)[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
            {headers.map((h) => (
              <th key={h} className="px-4 py-3">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-border last:border-0">
              {row.map((cell, j) => (
                <td key={j} className="px-4 py-3 text-ink-muted first:font-medium first:text-ink">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function SpendByCategorySection() {
  const { data } = useSpendByCategoryReport()
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Procurement spend by category</CardTitle>
        <ExportButtons
          title="Spend by Category"
          filename="spend-by-category"
          rows={data.rows.map((r) => ({ Category: r.category, Spend: r.spend }))}
          columns={[{ key: "Category", label: "Category" }, { key: "Spend", label: "Spend" }]}
        />
      </CardHeader>
      <CardContent>
        <Table headers={["Category", "Spend"]} rows={data.rows.map((r) => [r.category, r.spend.toFixed(2)])} />
      </CardContent>
    </Card>
  )
}

export function InventoryTurnoverSection() {
  const { data } = useInventoryTurnoverReport()
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Inventory turnover &amp; stock aging</CardTitle>
        <ExportButtons
          title="Inventory Turnover"
          filename="inventory-turnover"
          rows={data.rows.map((r) => ({ SKU: r.sku, Name: r.name, OnHand: r.onHand, Turnover: r.turnoverRatio ?? "", AgingDays: r.agingDays ?? "" }))}
          columns={[
            { key: "SKU", label: "SKU" },
            { key: "Name", label: "Name" },
            { key: "OnHand", label: "On Hand" },
            { key: "Turnover", label: "Turnover Ratio" },
            { key: "AgingDays", label: "Aging (days)" },
          ]}
        />
      </CardHeader>
      <CardContent>
        <Table
          headers={["SKU", "Name", "On hand", "Turnover (90d)", "Aging (days)"]}
          rows={data.rows.map((r) => [r.sku, r.name, r.onHand, r.turnoverRatio ?? "—", r.agingDays ?? "—"])}
        />
      </CardContent>
    </Card>
  )
}

export function SupplierPerformanceSection() {
  const { data } = useSupplierPerformanceReport()
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Supplier performance</CardTitle>
        <ExportButtons
          title="Supplier Performance"
          filename="supplier-performance"
          rows={data.rows.map((r) => ({
            Supplier: r.name,
            Country: r.country,
            Quality: r.qualityScore,
            Delivery: r.deliveryScore,
            Risk: r.riskScore,
            POs: r.poCount,
            Spend: r.totalSpend,
          }))}
          columns={[
            { key: "Supplier", label: "Supplier" },
            { key: "Country", label: "Country" },
            { key: "Quality", label: "Quality" },
            { key: "Delivery", label: "Delivery" },
            { key: "Risk", label: "Risk" },
            { key: "POs", label: "POs" },
            { key: "Spend", label: "Spend" },
          ]}
        />
      </CardHeader>
      <CardContent>
        <Table
          headers={["Supplier", "Country", "Quality", "Delivery", "Risk", "POs", "Spend"]}
          rows={data.rows.map((r) => [r.name, r.country, r.qualityScore, r.deliveryScore, r.riskScore, r.poCount, r.totalSpend.toFixed(2)])}
        />
      </CardContent>
    </Card>
  )
}

export function LogisticsCostSection() {
  const { data } = useLogisticsCostReport()
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Logistics &amp; landed cost</CardTitle>
        <ExportButtons
          title="Logistics Cost"
          filename="logistics-cost"
          rows={data.rows.map((r) => ({
            PO: r.poNumber ?? "",
            Route: r.route,
            Status: r.status,
            PurchaseCost: r.purchaseCost,
            Freight: r.freightTotal,
            LandedCost: r.landedCost,
          }))}
          columns={[
            { key: "PO", label: "PO" },
            { key: "Route", label: "Route" },
            { key: "Status", label: "Status" },
            { key: "PurchaseCost", label: "Purchase Cost" },
            { key: "Freight", label: "Freight" },
            { key: "LandedCost", label: "Landed Cost" },
          ]}
        />
      </CardHeader>
      <CardContent>
        <Table
          headers={["PO", "Route", "Status", "Purchase cost", "Freight", "Landed cost"]}
          rows={data.rows.map((r) => [r.poNumber ?? "—", r.route, r.status, r.purchaseCost.toFixed(2), r.freightTotal.toFixed(2), r.landedCost.toFixed(2)])}
        />
      </CardContent>
    </Card>
  )
}

export function MaintenanceCostSection() {
  const { data } = useMaintenanceCostReport()
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Maintenance cost by work order</CardTitle>
        <ExportButtons
          title="Maintenance Cost"
          filename="maintenance-cost"
          rows={data.rows.map((r) => ({
            WorkOrder: r.workOrderNumber,
            Equipment: r.equipment,
            Type: r.type,
            Status: r.status,
            Technician: r.technician ?? "",
            Parts: r.partsCost,
            Labor: r.laborCost,
            Vendor: r.vendorCost,
            Other: r.otherCost,
            Total: r.totalCost,
          }))}
          columns={[
            { key: "WorkOrder", label: "Work Order" },
            { key: "Equipment", label: "Equipment" },
            { key: "Type", label: "Type" },
            { key: "Status", label: "Status" },
            { key: "Technician", label: "Technician" },
            { key: "Parts", label: "Parts" },
            { key: "Labor", label: "Labor" },
            { key: "Vendor", label: "Vendor" },
            { key: "Other", label: "Other" },
            { key: "Total", label: "Total" },
          ]}
        />
      </CardHeader>
      <CardContent>
        <Table
          headers={["Work order", "Equipment", "Type", "Status", "Technician", "Parts", "Labor", "Vendor", "Other", "Total"]}
          rows={data.rows.map((r) => [
            r.workOrderNumber,
            r.equipment,
            r.type,
            r.status,
            r.technician ?? "—",
            r.partsCost.toFixed(2),
            r.laborCost.toFixed(2),
            r.vendorCost.toFixed(2),
            r.otherCost.toFixed(2),
            r.totalCost.toFixed(2),
          ])}
        />
      </CardContent>
    </Card>
  )
}
