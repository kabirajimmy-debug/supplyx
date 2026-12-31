"use client"

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"

import { useSpendAnalysis } from "@/hooks/use-spend-analysis"
import { CHART_COLOR } from "@/lib/chart-colors"

function formatMonth(month: string) {
  const [year, m] = month.split("-")
  return new Date(Number(year), Number(m) - 1, 1).toLocaleDateString(undefined, { month: "short", year: "2-digit" })
}

function CurrencyTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-[var(--shadow-md)]">
      <p className="font-medium text-ink">{label}</p>
      <p className="text-ink-muted">${payload[0].value.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
    </div>
  )
}

export function SpendTrendChart() {
  const { data } = useSpendAnalysis()

  if (data.byMonth.length === 0) {
    return <p className="py-10 text-center text-sm text-ink-faint">No committed purchase order spend recorded yet.</p>
  }

  const chartData = data.byMonth.map((m) => ({ month: formatMonth(m.month), amount: m.amount }))

  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <defs>
          <linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={CHART_COLOR.blue} stopOpacity={0.28} />
            <stop offset="100%" stopColor={CHART_COLOR.blue} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="#DDE3EA" />
        <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#5B6472" }} axisLine={{ stroke: "#DDE3EA" }} tickLine={false} />
        <YAxis tick={{ fontSize: 11, fill: "#5B6472" }} axisLine={false} tickLine={false} width={56} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
        <Tooltip content={<CurrencyTooltip />} />
        <Area type="monotone" dataKey="amount" stroke={CHART_COLOR.blue} strokeWidth={2} fill="url(#spendFill)" />
      </AreaChart>
    </ResponsiveContainer>
  )
}
