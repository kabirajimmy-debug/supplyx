import Link from "next/link"
import { AlertOctagon, AlertTriangle, Sparkles } from "lucide-react"

import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/empty-state"

export type AlertSeverity = "critical" | "warning" | "opportunity"

export interface AlertRow {
  id: string
  severity: AlertSeverity
  title: string
  subtitle: string
  actionLabel: string
  actionHref: string
}

const SEVERITY_CONFIG: Record<
  AlertSeverity,
  { icon: typeof AlertOctagon; label: string; border: string; bg: string; iconClass: string; badgeClass: string }
> = {
  critical: { icon: AlertOctagon, label: "Critical", border: "border-l-danger", bg: "bg-danger-tint/40", iconClass: "text-danger", badgeClass: "bg-danger-tint text-danger" },
  warning: { icon: AlertTriangle, label: "Warning", border: "border-l-warning", bg: "bg-warning-tint/40", iconClass: "text-warning", badgeClass: "bg-warning-tint text-warning" },
  opportunity: { icon: Sparkles, label: "Information", border: "border-l-info", bg: "bg-info-tint/40", iconClass: "text-info", badgeClass: "bg-info-tint text-info" },
}

/** Shared enterprise exception-card renderer used by the Control Tower attention panel and every module dashboard's alert list. */
export function AlertList({ alerts, emptyMessage = "No open issues — everything is on track." }: { alerts: AlertRow[]; emptyMessage?: string }) {
  if (alerts.length === 0) {
    return <EmptyState icon={Sparkles} title="Nothing flagged" description={emptyMessage} />
  }

  return (
    <ul className="space-y-2">
      {alerts.map((alert) => {
        const config = SEVERITY_CONFIG[alert.severity]
        return (
          <li
            key={alert.id}
            className={`flex items-start gap-3 rounded-lg border-l-4 ${config.border} ${config.bg} px-3 py-2.5`}
          >
            <config.icon className={`mt-0.5 size-4 shrink-0 ${config.iconClass}`} strokeWidth={2} />
            <div className="min-w-0 flex-1">
              <span className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase ${config.badgeClass}`}>
                {config.label}
              </span>
              <p className="mt-1 text-sm font-medium text-ink">{alert.title}</p>
              <p className="truncate text-xs text-ink-muted">{alert.subtitle}</p>
            </div>
            <Button size="sm" variant="outline" render={<Link href={alert.actionHref} />} nativeButton={false} className="shrink-0">
              {alert.actionLabel}
            </Button>
          </li>
        )
      })}
    </ul>
  )
}
