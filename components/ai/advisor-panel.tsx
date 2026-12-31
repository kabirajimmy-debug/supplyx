"use client"

import Link from "next/link"
import { Sparkles, ShieldAlert } from "lucide-react"

import { useAiAdvisor, useAiAdvisorSummary } from "@/hooks/use-ai"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { StatusBadge } from "@/components/status-badge"
import { EmptyState } from "@/components/empty-state"
import type { StatusTone } from "@/components/status-badge"

const LEVEL_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  LOW: { label: "Low", tone: "success" },
  MEDIUM: { label: "Medium", tone: "warning" },
  HIGH: { label: "High", tone: "maroon" },
  CRITICAL: { label: "Critical", tone: "danger" },
}

const ENTITY_HREF: Record<string, (id: string) => string> = {
  Supplier: (id) => `/dashboard/suppliers/${id}`,
  Product: (id) => `/dashboard/products/${id}`,
  Shipment: (id) => `/dashboard/logistics/shipments/${id}`,
  Contract: () => `/dashboard/finance`,
  Budget: () => `/dashboard/finance`,
  PurchaseOrder: (id) => `/dashboard/procurement/purchase-orders/${id}`,
}

export function AdvisorPanel() {
  const { data } = useAiAdvisor()
  const summary = useAiAdvisorSummary(data.aiConfigured && data.items.length > 0)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="size-4 text-violet" /> Insights
        </CardTitle>
        <CardDescription>
          Prioritized across suppliers, inventory, shipments, contracts, budgets, and invoice matching — computed live from
          your data, not manually entered.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!data.aiConfigured && (
          <p className="rounded-xl border border-warning-tint bg-warning-tint px-3 py-2 text-xs text-warning">
            The narrative summary below needs an AI key (<code>GEMINI_API_KEY</code>) configured — the flagged items themselves are
            still fully live.
          </p>
        )}
        {summary.isLoading && (
          <div className="space-y-2 rounded-xl bg-muted p-3" aria-live="polite">
            <p className="text-xs text-ink-muted">Writing a summary…</p>
            <div className="h-3 w-11/12 animate-pulse rounded bg-border" />
            <div className="h-3 w-3/4 animate-pulse rounded bg-border" />
          </div>
        )}
        {summary.data?.summary && <p className="rounded-xl bg-muted p-3 text-sm text-ink">{summary.data.summary}</p>}
        {summary.isError && (
          <p className="rounded-xl bg-muted px-3 py-2 text-xs text-ink-muted">
            The AI summary isn&apos;t available right now — the items below are still live.{" "}
            <button type="button" className="underline" onClick={() => summary.refetch()}>
              Try again
            </button>
          </p>
        )}

        {data.items.length === 0 ? (
          <EmptyState icon={ShieldAlert} title="Nothing flagged" description="No risk, budget, or match issues detected right now." />
        ) : (
          <ul className="divide-y divide-border">
            {data.items.slice(0, 8).map((item, i) => {
              const config = LEVEL_CONFIG[item.level]
              const href = ENTITY_HREF[item.entityType]?.(item.entityId)
              const Row = (
                <div className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{item.subject}</p>
                    <p className="truncate text-xs text-ink-muted">{item.dimension} — {item.detail}</p>
                  </div>
                  <StatusBadge label={config.label} tone={config.tone} />
                </div>
              )
              return (
                <li key={i}>
                  {href ? (
                    <Link href={href} className="block hover:opacity-80">
                      {Row}
                    </Link>
                  ) : (
                    Row
                  )}
                </li>
              )
            })}
          </ul>
        )}

        <Link href="/dashboard/risk" className="text-xs font-medium text-violet hover:underline">
          View full Risk Register &rarr;
        </Link>
      </CardContent>
    </Card>
  )
}
