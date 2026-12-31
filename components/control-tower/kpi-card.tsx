import Link from "next/link"
import type { LucideIcon } from "lucide-react"
import { ArrowDownRight, ArrowUpRight } from "lucide-react"

export type KpiAccent =
  | "brand"
  | "secondary"
  | "teal"
  | "success"
  | "warning"
  | "danger"
  | "purple"
  | "violet"
  | "maroon"
  | "indigo"
  | "orange"
  | "green"
  | "brightBlue"

const ACCENT_CLASSES: Record<KpiAccent, { chip: string; icon: string; bar: string }> = {
  brand: { chip: "bg-brand-tint", icon: "text-brand", bar: "bg-brand" },
  secondary: { chip: "bg-secondary-blue-tint", icon: "text-secondary-blue", bar: "bg-secondary-blue" },
  teal: { chip: "bg-accent-teal-tint", icon: "text-accent-teal", bar: "bg-accent-teal" },
  success: { chip: "bg-success-tint", icon: "text-success", bar: "bg-success" },
  warning: { chip: "bg-warning-tint", icon: "text-warning", bar: "bg-warning" },
  danger: { chip: "bg-danger-tint", icon: "text-danger", bar: "bg-danger" },
  purple: { chip: "bg-purple-tint", icon: "text-purple", bar: "bg-purple" },
  violet: { chip: "bg-violet-tint", icon: "text-violet", bar: "bg-violet" },
  maroon: { chip: "bg-maroon-tint", icon: "text-maroon", bar: "bg-maroon" },
  indigo: { chip: "bg-indigo-tint", icon: "text-indigo", bar: "bg-indigo" },
  orange: { chip: "bg-orange-tint", icon: "text-orange", bar: "bg-orange" },
  green: { chip: "bg-green-tint", icon: "text-green", bar: "bg-green" },
  brightBlue: { chip: "bg-bright-blue-tint", icon: "text-bright-blue", bar: "bg-bright-blue" },
}

interface KpiCardProps {
  label: string
  value: string
  icon: LucideIcon
  accent: KpiAccent
  href?: string
  /** Only render when a real prior-period comparison exists — never a fabricated delta. */
  trend?: { deltaPercent: number; label: string }
}

export function KpiCard({ label, value, icon: Icon, accent, href, trend }: KpiCardProps) {
  const { chip, icon, bar } = ACCENT_CLASSES[accent]

  const content = (
    <div className="group relative flex h-full items-center gap-2.5 overflow-hidden rounded-xl border border-border bg-card p-2.5 pt-3 shadow-[var(--shadow-sm)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-md)]">
      <span className={`absolute inset-x-0 top-0 h-[3px] ${bar}`} />
      <div className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${chip}`}>
        <Icon className={`size-[18px] ${icon}`} strokeWidth={2} />
      </div>
      <div className="min-w-0">
        <p className="truncate text-lg leading-tight font-bold tabular-nums text-ink">{value}</p>
        <p className="truncate text-xs font-medium text-ink-muted">{label}</p>
        {trend && (
          <p className={`flex items-center gap-0.5 text-[11px] font-semibold ${trend.deltaPercent >= 0 ? "text-success" : "text-danger"}`}>
            {trend.deltaPercent >= 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
            {Math.abs(trend.deltaPercent).toFixed(1)}%
          </p>
        )}
      </div>
    </div>
  )

  return href ? (
    <Link href={href} className="block h-full" title={label}>
      {content}
    </Link>
  ) : (
    content
  )
}
