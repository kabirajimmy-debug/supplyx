"use client"

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts"

import { useSpendAnalysis } from "@/hooks/use-spend-analysis"
import { chartColor } from "@/lib/chart-colors"

function CurrencyTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-[var(--shadow-md)]">
      <p className="font-medium text-ink">{label}</p>
      <p className="text-ink-muted">${payload[0].value.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
    </div>
  )
}

export function SpendByCategoryChart() {
  const { data } = useSpendAnalysis()

  if (data.byCategory.length === 0) {
    return <p className="py-10 text-center text-sm text-ink-faint">No committed purchase order spend recorded yet.</p>
  }

  const chartData = data.byCategory.slice(0, 8)

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={chartData} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
        <CartesianGrid horizontal={false} stroke="#DDE3EA" />
        <XAxis type="number" tick={{ fontSize: 11, fill: "#5B6472" }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
        <YAxis type="category" dataKey="category" tick={{ fontSize: 11, fill: "#5B6472" }} axisLine={false} tickLine={false} width={110} />
        <Tooltip content={<CurrencyTooltip />} cursor={{ fill: "rgba(30,42,94,0.05)" }} />
        <Bar dataKey="amount" radius={[0, 4, 4, 0]}>
          {chartData.map((entry, i) => (
            <Cell key={entry.category} fill={chartColor(i)} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
