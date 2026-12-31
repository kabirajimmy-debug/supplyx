import { notFound } from "next/navigation"

import { getPublicRfqInvite } from "@/lib/rfqs"
import { PublicRfqQuoteForm } from "@/components/procurement/public-rfq-quote-form"
import { StatusBadge } from "@/components/status-badge"

const STATUS_LABELS: Record<string, { label: string; tone: "faint" | "info" | "success" | "warning" }> = {
  OPEN: { label: "Open for quotations", tone: "success" },
  CLOSED: { label: "Closed", tone: "faint" },
  AWARDED: { label: "Awarded", tone: "info" },
  CANCELLED: { label: "Cancelled", tone: "faint" },
}

export default async function PublicRfqPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const invite = await getPublicRfqInvite(token)
  if (!invite) notFound()

  const canQuote = invite.status === "OPEN"
  const statusConfig = STATUS_LABELS[invite.status] ?? { label: invite.status, tone: "faint" as const }

  return (
    <div className="mx-auto min-h-screen max-w-3xl bg-background px-4 py-10 text-ink">
      <div className="mb-6 text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">📄 Request for Quotation</p>
        <h1 className="mt-1 text-2xl font-bold">{invite.title}</h1>
        <p className="text-sm text-ink-muted">
          From {invite.postedBy} — addressed to {invite.supplierName}
        </p>
        <div className="mt-2 flex justify-center">
          <StatusBadge label={statusConfig.label} tone={statusConfig.tone} />
        </div>
      </div>

      <div className="space-y-6 rounded-2xl border border-border bg-card p-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Quotation due date</p>
            <p className="mt-1">{invite.dueDate ? new Date(invite.dueDate).toLocaleDateString() : "Not specified"}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Delivery location</p>
            <p className="mt-1">{invite.deliveryLocation ?? "Not specified"}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Required delivery date</p>
            <p className="mt-1">{invite.requiredDeliveryDate ? new Date(invite.requiredDeliveryDate).toLocaleDateString() : "Not specified"}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Payment terms requested</p>
            <p className="mt-1">{invite.paymentTermsRequested ?? "Not specified"}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Incoterm</p>
            <p className="mt-1">{invite.incoterm ?? "Not specified"}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Quotation validity required</p>
            <p className="mt-1">{invite.quotationValidityDays != null ? `${invite.quotationValidityDays} days` : "Not specified"}</p>
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Requested items</p>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  <th className="px-3 py-2">Description</th>
                  <th className="px-3 py-2">Specification</th>
                  <th className="px-3 py-2">Qty</th>
                </tr>
              </thead>
              <tbody>
                {invite.lines.map((line) => (
                  <tr key={line.id} className="border-t border-border">
                    <td className="px-3 py-2 text-ink">{line.description}</td>
                    <td className="px-3 py-2 text-ink-muted">{line.specification ?? "—"}</td>
                    <td className="px-3 py-2 tabular-nums text-ink-muted">
                      {line.qty} {line.uom}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-border bg-card p-6">
        <h2 className="mb-3 text-base font-semibold">Submit your quotation</h2>
        {canQuote ? (
          <PublicRfqQuoteForm token={token} lines={invite.lines} />
        ) : (
          <p className="text-sm text-ink-muted">This RFQ is no longer accepting quotations.</p>
        )}
      </div>
    </div>
  )
}
