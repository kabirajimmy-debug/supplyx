import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export interface SheetColumn<T> {
  key: string
  label: string
  align?: "left" | "right"
  width?: string
  render?: (row: T) => ReactNode
}

/**
 * A dense, grid-lined table — every cell bordered, header shaded, numeric
 * columns right-aligned with tabular figures — for pages that read better as
 * a spreadsheet than as cards (e.g. line items, cost comparisons, spend
 * breakdowns). Use TableSkeleton/EmptyState around it exactly like any other
 * data-fetching table; this component is purely presentational.
 */
export function SheetTable<T>({
  columns,
  rows,
  getRowKey,
  footer,
}: {
  columns: SheetColumn<T>[]
  rows: T[]
  getRowKey: (row: T, index: number) => string
  footer?: ReactNode
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                style={col.width ? { width: col.width } : undefined}
                className={cn(
                  "border border-border bg-muted px-3 py-2 text-left text-xs font-semibold tracking-wide text-ink-muted uppercase",
                  col.align === "right" && "text-right"
                )}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={getRowKey(row, i)} className="hover:bg-muted/40">
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={cn("border border-border px-3 py-2 text-ink", col.align === "right" && "text-right tabular-nums")}
                >
                  {col.render ? col.render(row) : String((row as Record<string, unknown>)[col.key] ?? "")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer}
      </table>
    </div>
  )
}
