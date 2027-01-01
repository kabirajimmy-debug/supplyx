import type { ReactNode } from "react"

/** Label/value grid for document detail pages. Empty values are hidden. */
export function DetailGrid({ items, columns = 3 }: { items: { label: string; value: ReactNode | null | undefined }[]; columns?: 2 | 3 | 4 }) {
  const visible = items.filter((i) => i.value !== null && i.value !== undefined && i.value !== "")
  if (visible.length === 0) return <p className="text-sm text-ink-faint">No details recorded.</p>
  const cols = columns === 4 ? "lg:grid-cols-4" : columns === 2 ? "lg:grid-cols-2" : "lg:grid-cols-3"
  return (
    <dl className={`grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 ${cols}`}>
      {visible.map((i) => (
        <div key={i.label} className="min-w-0">
          <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{i.label}</dt>
          <dd className="mt-0.5 break-words text-ink">{i.value}</dd>
        </div>
      ))}
    </dl>
  )
}
