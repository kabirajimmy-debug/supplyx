"use client"

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"

import { useSuppliersDashboard } from "@/hooks/use-suppliers-dashboard"
import { CHART_COLOR } from "@/lib/chart-colors"

function CurrencyTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-[var(--shadow-md)]">
      <p className="font-medium text-ink">{label}</p>
      <p className="text-ink-muted">${payload[0].value.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
    </div>
  )
}

export function SuppliersTopSpendChart() {
  const { data } = useSuppliersDashboard()

  if (data.topBySpend.length === 0) {
    return <p className="py-10 text-center text-sm text-ink-faint">No committed spend recorded yet.</p>
  }

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data.topBySpend} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
        <CartesianGrid horizontal={false} stroke="#DDE3EA" />
        <XAxis type="number" tick={{ fontSize: 11, fill: "#5B6472" }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
        <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "#5B6472" }} axisLine={false} tickLine={false} width={110} />
        <Tooltip content={<CurrencyTooltip />} cursor={{ fill: "rgba(30,42,94,0.05)" }} />
        <Bar dataKey="totalSpend" fill={CHART_COLOR.blue} radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
