"use client"

import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts"

import { useSuppliersDashboard } from "@/hooks/use-suppliers-dashboard"
import { CHART_COLOR } from "@/lib/chart-colors"

const STATUS_COLORS: Record<string, string> = {
  APPLICATION: "#8B95A5",
  VERIFICATION: CHART_COLOR.amber,
  DOCUMENT_REVIEW: CHART_COLOR.amber,
  APPROVAL: CHART_COLOR.blue,
  ACTIVE: CHART_COLOR.emerald,
  REJECTED: CHART_COLOR.crimson,
  SUSPENDED: CHART_COLOR.crimson,
}

export function SuppliersStatusChart() {
  const { data } = useSuppliersDashboard()

  if (data.byStatus.length === 0) {
    return <p className="py-10 text-center text-sm text-ink-faint">No suppliers recorded yet.</p>
  }

  const chartData = data.byStatus.map((s) => ({ name: s.status.replaceAll("_", " "), value: s.count, key: s.status }))

  return (
    <ResponsiveContainer width="100%" height={220}>
      <PieChart>
        <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={45} outerRadius={75} stroke="none">
          {chartData.map((entry) => (
            <Cell key={entry.key} fill={STATUS_COLORS[entry.key] ?? "#8B95A5"} />
          ))}
        </Pie>
        <Tooltip />
        <Legend wrapperStyle={{ fontSize: 11 }} />
      </PieChart>
    </ResponsiveContainer>
  )
}
