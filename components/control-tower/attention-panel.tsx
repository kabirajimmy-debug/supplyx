"use client"

import Link from "next/link"

import { useActionCenter } from "@/hooks/use-action-center"
import { useAiAdvisor, useAiAdvisorSummary } from "@/hooks/use-ai"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { AlertList, type AlertRow, type AlertSeverity } from "@/components/control-tower/alert-list"

const ADVISOR_LEVEL_TO_SEVERITY: Record<string, AlertSeverity> = {
  CRITICAL: "critical",
  HIGH: "critical",
  MEDIUM: "warning",
  LOW: "opportunity",
}

const ADVISOR_ENTITY_HREF: Record<string, (id: string) => string> = {
  Supplier: (id) => `/dashboard/suppliers/${id}`,
  Product: (id) => `/dashboard/products/${id}`,
  Shipment: (id) => `/dashboard/logistics/shipments/${id}`,
  Contract: () => `/dashboard/finance`,
  Budget: () => `/dashboard/finance`,
  PurchaseOrder: (id) => `/dashboard/procurement/purchase-orders/${id}`,
}

const SEVERITY_ORDER: Record<AlertSeverity, number> = { critical: 0, warning: 1, opportunity: 2 }

/**
 * Merges the computed operational alerts (Action Center) with the AI Advisor's
 * risk register into one "What needs your attention" list, using the same
 * severity/icon language for both. Real data only — the AI items are just
 * mapped from their existing LOW/MEDIUM/HIGH/CRITICAL level onto the same
 * critical/warning/opportunity scale the operational alerts already use.
 */
export function AttentionPanel() {
  const { data: actionData } = useActionCenter()
  const { data: advisorData } = useAiAdvisor()
  // Loaded on its own so the alerts never wait for the AI service.
  const summary = useAiAdvisorSummary(advisorData.aiConfigured && advisorData.items.length > 0)

  const operationalRows: AlertRow[] = actionData.alerts.map((a) => ({
    id: a.id,
    severity: a.severity,
    title: a.title,
    subtitle: a.subtitle,
    actionLabel: a.actionLabel,
    actionHref: a.actionHref,
  }))

  const advisorRows: AlertRow[] = advisorData.items.map((item, i) => ({
    id: `advisor-${i}`,
    severity: ADVISOR_LEVEL_TO_SEVERITY[item.level] ?? "warning",
    title: item.subject,
    subtitle: `${item.dimension} — ${item.detail}`,
    actionLabel: "View",
    actionHref: ADVISOR_ENTITY_HREF[item.entityType]?.(item.entityId) ?? "/dashboard/risk",
  }))

  const rows = [...operationalRows, ...advisorRows].sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">What needs your attention</CardTitle>
        <CardDescription>
          Real, computed issues across inventory, shipments, customs, suppliers, contracts and budgets — nothing here is
          manually entered.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!advisorData.aiConfigured && (
          <p className="rounded-xl border border-warning-tint bg-warning-tint px-3 py-2 text-xs text-warning">
            The AI narrative summary needs an AI key (<code>GEMINI_API_KEY</code>) configured — the flagged items below are still fully
            live.
          </p>
        )}
        {summary.isLoading && (
          <div className="space-y-2 rounded-xl bg-muted p-3" aria-live="polite">
            <p className="text-xs text-ink-muted">Writing a summary…</p>
            <div className="h-3 w-11/12 animate-pulse rounded bg-border" />
          </div>
        )}
        {summary.data?.summary && <p className="rounded-xl bg-muted p-3 text-sm text-ink">{summary.data.summary}</p>}

        <AlertList alerts={rows} />

        <Link href="/dashboard/risk" className="text-xs font-medium text-brand hover:underline">
          View full Risk Register &rarr;
        </Link>
      </CardContent>
    </Card>
  )
}
