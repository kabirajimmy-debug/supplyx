"use client"

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts"

import { useLogisticsDashboard } from "@/hooks/use-logistics-dashboard"
import { CHART_COLOR } from "@/lib/chart-colors"

const MODE_LABELS: Record<string, string> = { sea: "Sea", air: "Air", road: "Road", rail: "Rail" }
const MODE_COLORS: Record<string, string> = { sea: CHART_COLOR.blue, air: CHART_COLOR.teal, road: CHART_COLOR.orange, rail: CHART_COLOR.purple }

export function ShipmentsByModeChart() {
  const { data } = useLogisticsDashboard()

  if (data.byMode.length === 0) {
    return <p className="py-10 text-center text-sm text-ink-faint">No shipments recorded yet.</p>
  }

  const chartData = data.byMode.map((m) => ({ mode: MODE_LABELS[m.mode] ?? m.mode, count: m.count, key: m.mode }))

  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#DDE3EA" />
        <XAxis dataKey="mode" tick={{ fontSize: 11, fill: "#5B6472" }} axisLine={{ stroke: "#DDE3EA" }} tickLine={false} />
        <YAxis tick={{ fontSize: 11, fill: "#5B6472" }} axisLine={false} tickLine={false} width={32} allowDecimals={false} />
        <Tooltip cursor={{ fill: "rgba(30,42,94,0.05)" }} />
        <Bar dataKey="count" radius={[4, 4, 0, 0]}>
          {chartData.map((entry) => (
            <Cell key={entry.key} fill={MODE_COLORS[entry.key] ?? "#8B95A5"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
