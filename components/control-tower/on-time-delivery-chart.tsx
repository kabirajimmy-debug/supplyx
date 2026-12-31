"use client"

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts"

import { useControlTower } from "@/hooks/use-control-tower"
import { CHART_COLOR } from "@/lib/chart-colors"

export function OnTimeDeliveryChart() {
  const { data } = useControlTower()

  if (data.onTimeDeliveryPercent == null) {
    return <p className="py-10 text-center text-sm text-ink-faint">Not enough delivered shipments with an ETA yet to compute on-time performance.</p>
  }

  const onTime = data.onTimeDeliveryPercent
  const late = 100 - onTime
  const chartData = [
    { name: "On time", value: onTime },
    { name: "Late", value: late },
  ]

  return (
    <div className="flex items-center gap-6">
      <ResponsiveContainer width={140} height={140}>
        <PieChart>
          <Pie data={chartData} dataKey="value" innerRadius={45} outerRadius={65} startAngle={90} endAngle={-270} stroke="none">
            <Cell fill={CHART_COLOR.emerald} />
            <Cell fill="#DDE3EA" />
          </Pie>
          <Tooltip formatter={(value) => `${Number(value).toFixed(0)}%`} />
        </PieChart>
      </ResponsiveContainer>
      <div>
        <p className="text-3xl font-bold tabular-nums text-ink">{onTime.toFixed(0)}%</p>
        <p className="text-xs font-medium text-ink-muted">On-time delivery</p>
        <p className="mt-2 text-xs text-ink-faint">Based on delivered shipments with a recorded ETA</p>
      </div>
    </div>
  )
}
