"use client"

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"
import { CHART_COLOR } from "@/lib/chart-colors"

function formatMonth(month: string) {
  const [year, m] = month.split("-")
  return new Date(Number(year), Number(m) - 1, 1).toLocaleDateString(undefined, { month: "short", year: "2-digit" })
}

export function SuperAdminGrowthChart({ data, color, label }: { data: { month: string; count: number }[]; color: keyof typeof CHART_COLOR; label: string }) {
  if (data.length === 0) {
    return <p className="py-10 text-center text-sm text-ink-faint">No data recorded yet.</p>
  }

  const chartData = data.map((d) => ({ month: formatMonth(d.month), count: d.count }))
  const hex = CHART_COLOR[color]
  const gradientId = `growth-${color}`

  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={hex} stopOpacity={0.28} />
            <stop offset="100%" stopColor={hex} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="#DDE3EA" />
        <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#5B6472" }} axisLine={{ stroke: "#DDE3EA" }} tickLine={false} />
        <YAxis tick={{ fontSize: 11, fill: "#5B6472" }} axisLine={false} tickLine={false} width={32} allowDecimals={false} />
        <Tooltip formatter={(value) => [`${value} ${label}`, ""]} />
        <Area type="monotone" dataKey="count" stroke={hex} strokeWidth={2} fill={`url(#${gradientId})`} />
      </AreaChart>
    </ResponsiveContainer>
  )
}
