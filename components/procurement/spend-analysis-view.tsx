"use client"

import { useSpendAnalysis } from "@/hooks/use-spend-analysis"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState } from "@/components/empty-state"
import { SheetTable } from "@/components/dashboard/sheet-table"
import { PieChart } from "lucide-react"

export function SpendAnalysisView() {
  const { data } = useSpendAnalysis()

  if (data.total === 0) {
    return (
      <EmptyState
        icon={PieChart}
        title="No committed spend yet"
        description="Spend analysis is calculated from approved and later-stage purchase orders."
      />
    )
  }

  const supplierShare = data.bySupplier.map((s) => ({ ...s, share: (s.total / data.total) * 100 }))

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Summary</CardTitle>
        </CardHeader>
        <CardContent className="p-4 pt-0">
          <SheetTable
            columns={[
              { key: "metric", label: "Metric" },
              { key: "value", label: "Value", align: "right" },
            ]}
            rows={[
              { metric: "Total committed spend", value: data.total.toFixed(2) },
              { metric: "Suppliers", value: String(data.bySupplier.length) },
              { metric: "Months tracked", value: String(data.byMonth.length) },
            ]}
            getRowKey={(row) => row.metric}
          />
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Spend by month</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <SheetTable
              columns={[
                { key: "month", label: "Month" },
                { key: "amount", label: "Amount", align: "right", render: (m) => m.amount.toFixed(2) },
              ]}
              rows={data.byMonth}
              getRowKey={(m) => m.month}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Spend by supplier</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <SheetTable
              columns={[
                { key: "supplierName", label: "Supplier" },
                { key: "total", label: "Amount", align: "right", render: (s) => s.total.toFixed(2) },
                { key: "share", label: "% of total", align: "right", render: (s) => `${s.share.toFixed(1)}%` },
              ]}
              rows={supplierShare}
              getRowKey={(s) => s.supplierId}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
