"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { useWorkOrders } from "@/hooks/use-maintenance"
import { Button } from "@/components/ui/button"
import { WORK_ORDER_PRIORITY_CONFIG } from "@/lib/status-config"
import { cn } from "@/lib/utils"

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

function dateKey(d: Date) {
  return d.toISOString().slice(0, 10)
}

/**
 * A month-grid calendar of work orders by scheduled date, colored by
 * priority. Click a day's item to open the work order. No drag-and-drop
 * rescheduling in this pass — that would need real drag state + an API call
 * on drop, deferred rather than faked with a non-functional handle.
 */
export function MaintenanceCalendar() {
  const { data } = useWorkOrders()
  const [cursor, setCursor] = useState(() => new Date())

  const ordersByDay = useMemo(() => {
    const map = new Map<string, typeof data.workOrders>()
    for (const wo of data.workOrders) {
      const date = wo.scheduledAt ?? wo.scheduledCompletionAt
      if (!date) continue
      const key = dateKey(new Date(date))
      map.set(key, [...(map.get(key) ?? []), wo])
    }
    return map
  }, [data])

  const year = cursor.getFullYear()
  const month = cursor.getMonth()
  const firstOfMonth = new Date(year, month, 1)
  const startOffset = firstOfMonth.getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const today = dateKey(new Date())

  const cells: (Date | null)[] = [...Array(startOffset).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1))]
  while (cells.length % 7 !== 0) cells.push(null)

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-base font-semibold text-ink">
          {firstOfMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
        </h3>
        <div className="flex gap-1">
          <Button size="icon-sm" variant="outline" onClick={() => setCursor(new Date(year, month - 1, 1))}>
            <ChevronLeft className="size-4" />
          </Button>
          <Button size="sm" variant="outline" onClick={() => setCursor(new Date())}>
            Today
          </Button>
          <Button size="icon-sm" variant="outline" onClick={() => setCursor(new Date(year, month + 1, 1))}>
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border border-border bg-border text-xs">
        {WEEKDAYS.map((d) => (
          <div key={d} className="bg-muted px-2 py-1.5 text-center font-semibold text-ink-muted">
            {d}
          </div>
        ))}
        {cells.map((date, i) => {
          const key = date ? dateKey(date) : `blank-${i}`
          const dayOrders = date ? (ordersByDay.get(key) ?? []) : []
          return (
            <div key={key} className={cn("min-h-24 bg-card p-1.5", !date && "bg-muted/40")}>
              {date && (
                <>
                  <p className={cn("mb-1 text-right text-xs", key === today ? "font-bold text-brand" : "text-ink-faint")}>{date.getDate()}</p>
                  <div className="space-y-1">
                    {dayOrders.slice(0, 3).map((wo) => {
                      const p = WORK_ORDER_PRIORITY_CONFIG[wo.priority] ?? { label: wo.priority, tone: "faint" as const }
                      return (
                        <Link
                          key={wo.id}
                          href={`/dashboard/maintenance/work-orders/${wo.id}`}
                          className={cn(
                            "block truncate rounded px-1 py-0.5 text-[11px] font-medium hover:opacity-80",
                            p.tone === "danger" && "bg-danger-tint text-danger",
                            p.tone === "warning" && "bg-warning-tint text-warning",
                            p.tone === "info" && "bg-info-tint text-info",
                            p.tone === "faint" && "bg-muted text-ink-muted"
                          )}
                        >
                          {wo.equipment.assetNumber ?? wo.equipment.name}
                        </Link>
                      )
                    })}
                    {dayOrders.length > 3 && <p className="text-[10px] text-ink-faint">+{dayOrders.length - 3} more</p>}
                  </div>
                </>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
