"use client"

import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts"

import { useLogisticsDashboard } from "@/hooks/use-logistics-dashboard"
import { CHART_COLOR } from "@/lib/chart-colors"

const STATUS_COLORS: Record<string, string> = {
  PLANNED: "#8B95A5",
  BOOKED: CHART_COLOR.blue,
  PICKUP: CHART_COLOR.blue,
  AT_ORIGIN: CHART_COLOR.blue,
  IN_TRANSIT: CHART_COLOR.teal,
  AT_PORT: CHART_COLOR.teal,
  CUSTOMS: CHART_COLOR.amber,
  RELEASED: CHART_COLOR.purple,
  IN_TRANSIT_INLAND: CHART_COLOR.teal,
  DELIVERED: CHART_COLOR.emerald,
}

export function ShipmentsByStatusChart() {
  const { data } = useLogisticsDashboard()

  if (data.byStatus.length === 0) {
    return <p className="py-10 text-center text-sm text-ink-faint">No shipments recorded yet.</p>
  }

  const chartData = data.byStatus.map((s) => ({ name: s.status.replaceAll("_", " "), value: s.count, key: s.status }))

  return (
    <ResponsiveContainer width="100%" height={240}>
      <PieChart>
        <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} stroke="none">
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
