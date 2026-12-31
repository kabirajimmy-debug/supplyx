"use client"

import { useState } from "react"
import { toast } from "sonner"
import { PackageSearch, Sparkles } from "lucide-react"

import { useReplenishmentSuggestions, useCreateRequisitionFromSuggestion, type ReplenishmentSuggestion } from "@/hooks/use-ai"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
import { EmptyState } from "@/components/empty-state"

function SuggestionRow({ s, rationale }: { s: ReplenishmentSuggestion; rationale: string | undefined }) {
  const [created, setCreated] = useState(false)
  const createMutation = useCreateRequisitionFromSuggestion()

  async function handleCreate() {
    try {
      await createMutation.mutateAsync({
        department: "Inventory (AI-suggested)",
        currency: "USD",
        justification: `AI Advisor suggestion: ${s.name} is at ${s.onHand} on hand, at/below its reorder point of ${s.reorderPoint}.`,
        lines: [
          {
            productId: s.productId,
            description: `Restock ${s.name}`,
            qty: s.suggestedQty,
            uom: s.uom,
            targetPrice: s.estimatedUnitCost ?? undefined,
          },
        ],
      })
      setCreated(true)
      toast.success("Draft requisition created — review it under Procurement > Requisitions")
    } catch {
      toast.error("Couldn't create the requisition — please try again")
    }
  }

  return (
    <tr className="border-b border-border last:border-0 align-top">
      <td className="px-4 py-3">
        <p className="font-medium text-ink">{s.name}</p>
        <p className="text-xs text-ink-faint">{s.sku}</p>
        {rationale && <p className="mt-1 text-xs text-ink-muted">{rationale}</p>}
      </td>
      <td className="px-4 py-3 tabular-nums text-ink-muted">
        {s.onHand} / {s.reorderPoint}
      </td>
      <td className="px-4 py-3 text-ink-muted">{s.supplierName ?? "No supplier set"}</td>
      <td className="px-4 py-3 tabular-nums text-ink-muted">{s.suggestedQty} {s.uom}</td>
      <td className="px-4 py-3">
        {s.alreadyInFlight ? (
          <StatusBadge label="Already drafted" tone="faint" />
        ) : created ? (
          <StatusBadge label="Requisition created" tone="success" />
        ) : (
          <Button size="sm" variant="outline" onClick={handleCreate} disabled={createMutation.isPending}>
            {createMutation.isPending ? "Creating..." : "Create requisition"}
          </Button>
        )}
      </td>
    </tr>
  )
}

export function ReplenishmentAdvisor() {
  const { data } = useReplenishmentSuggestions()

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="size-4 text-brand" /> Replenishment Advisor
        </CardTitle>
        <CardDescription>
          Products at or below their reorder point right now, computed from real inventory transactions. Nothing is
          created until you click Create requisition.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!data.aiConfigured && (
          <p className="mb-4 rounded-xl border border-warning-tint bg-warning-tint px-3 py-2 text-xs text-warning">
            Per-item rationale needs an AI key (<code>GEMINI_API_KEY</code>) configured — the reorder detection itself is fully
            live either way.
          </p>
        )}
        {data.suggestions.length === 0 ? (
          <EmptyState
            icon={PackageSearch}
            title="Nothing to reorder"
            description="Every active product with a reorder point set is currently above it."
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">On hand / reorder pt</th>
                  <th className="px-4 py-3">Preferred supplier</th>
                  <th className="px-4 py-3">Suggested qty</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {data.suggestions.map((s) => (
                  <SuggestionRow key={s.productId} s={s} rationale={data.rationale?.[s.productId]} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
