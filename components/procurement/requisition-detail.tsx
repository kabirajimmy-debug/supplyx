"use client"

import Link from "next/link"
import { toast } from "sonner"

import { useRequisition, useSubmitRequisition, useDecideRequisition } from "@/hooks/use-requisitions"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
import { REQUISITION_STATUS_CONFIG } from "@/lib/status-config"

export function RequisitionDetail({ id }: { id: string }) {
  const { data: req } = useRequisition(id)
  const submitMutation = useSubmitRequisition(id)
  const decideMutation = useDecideRequisition(id)
  const config = REQUISITION_STATUS_CONFIG[req.status] ?? { label: req.status, tone: "faint" as const }

  async function handleSubmit() {
    try {
      await submitMutation.mutateAsync()
      toast.success("Requisition submitted")
    } catch {
      toast.error("Couldn't submit — please try again")
    }
  }

  async function handleDecide(decision: "APPROVED" | "REJECTED") {
    try {
      await decideMutation.mutateAsync({ decision })
      toast.success(decision === "APPROVED" ? "Approved" : "Rejected")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't record decision")
    }
  }

  const total = req.lines.reduce((sum, line) => sum + Number(line.targetPrice ?? 0) * Number(line.qty), 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-ink">Requisition by {req.requestedBy.name}</h2>
            <StatusBadge label={config.label} tone={config.tone} />
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            {req.department ?? "No department"} · {req.currency} {total.toFixed(2)} estimated
          </p>
        </div>
        <div className="flex gap-2">
          {req.status === "DRAFT" && (
            <Button size="sm" onClick={handleSubmit} disabled={submitMutation.isPending}>
              {submitMutation.isPending ? "Submitting..." : "Submit for approval"}
            </Button>
          )}
          {req.status === "PENDING_APPROVAL" && (
            <>
              <Button size="sm" onClick={() => handleDecide("APPROVED")} disabled={decideMutation.isPending}>
                Approve
              </Button>
              <Button size="sm" variant="destructive" onClick={() => handleDecide("REJECTED")} disabled={decideMutation.isPending}>
                Reject
              </Button>
            </>
          )}
          {req.status === "APPROVED" && (
            <Button
              size="sm"
              variant="outline"
              render={<Link href={`/dashboard/procurement/rfqs/new?requisitionId=${id}`} />}
              nativeButton={false}
            >
              Convert to RFQ
            </Button>
          )}
        </div>
      </div>

      {req.justification && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Justification</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-ink-muted">{req.justification}</CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Lines</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Qty</th>
                <th className="px-4 py-3">UOM</th>
                <th className="px-4 py-3">Target price</th>
              </tr>
            </thead>
            <tbody>
              {req.lines.map((line) => (
                <tr key={line.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 text-ink">{line.description}</td>
                  <td className="px-4 py-3 text-ink-muted">{line.qty}</td>
                  <td className="px-4 py-3 text-ink-muted">{line.uom}</td>
                  <td className="px-4 py-3 text-ink-muted">{line.targetPrice ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {req.approval && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Approval history</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {req.approval.decisions.length === 0 ? (
              <p className="text-ink-faint">No decisions recorded yet — currently at step {req.approval.currentStep + 1}.</p>
            ) : (
              req.approval.decisions.map((d) => (
                <div key={d.id} className="flex items-center justify-between">
                  <span className="text-ink">
                    Step {d.stepIndex + 1}: {d.decision}
                    {d.note && ` — ${d.note}`}
                  </span>
                  <span className="text-xs text-ink-muted">{new Date(d.createdAt).toLocaleString()}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {req.rfqs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Linked RFQs</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {req.rfqs.map((rfq) => (
              <Link key={rfq.id} href={`/dashboard/procurement/rfqs/${rfq.id}`} className="block text-ink hover:text-brand">
                {rfq.title} — {rfq.status}
              </Link>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
