"use client"

import { useState } from "react"
import { toast } from "sonner"

import { useSubmitPublicQuotation, type PublicRfqInvite } from "@/hooks/use-public-rfq"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export function PublicRfqQuoteForm({ token, lines }: { token: string; lines: PublicRfqInvite["lines"] }) {
  const [currency, setCurrency] = useState("USD")
  const [validUntil, setValidUntil] = useState("")
  const [lineValues, setLineValues] = useState<Record<string, { unitPrice: string; leadTimeDays: string; moq: string }>>(
    Object.fromEntries(lines.map((l) => [l.id, { unitPrice: "", leadTimeDays: "", moq: "" }]))
  )
  const [submitted, setSubmitted] = useState(false)
  const submitMutation = useSubmitPublicQuotation(token)

  function setLineValue(lineId: string, field: "unitPrice" | "leadTimeDays" | "moq", value: string) {
    setLineValues((prev) => ({ ...prev, [lineId]: { ...prev[lineId], [field]: value } }))
  }

  async function handleSubmit() {
    const quoteLines = lines
      .map((l) => ({ rfqLineId: l.id, ...lineValues[l.id] }))
      .filter((l) => l.unitPrice !== "")
      .map((l) => ({
        rfqLineId: l.rfqLineId,
        unitPrice: Number(l.unitPrice),
        leadTimeDays: l.leadTimeDays ? Number(l.leadTimeDays) : undefined,
        moq: l.moq ? Number(l.moq) : undefined,
      }))

    if (quoteLines.length === 0) {
      toast.error("Enter a unit price for at least one line")
      return
    }

    try {
      await submitMutation.mutateAsync({ currency, validUntil: validUntil || undefined, lines: quoteLines })
      setSubmitted(true)
      toast.success("Quotation submitted")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't submit quotation")
    }
  }

  if (submitted) {
    return (
      <div className="rounded-xl border border-success/30 bg-success-tint p-4 text-sm text-success">
        Your quotation has been submitted. You can revisit this link to update it any time before the buyer awards the RFQ.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">Currency</label>
          <Input value={currency} onChange={(e) => setCurrency(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">Quotation valid until</label>
          <Input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
              <th className="px-3 py-2">Description</th>
              <th className="px-3 py-2">Qty</th>
              <th className="px-3 py-2">Unit price *</th>
              <th className="px-3 py-2">Lead time (days)</th>
              <th className="px-3 py-2">MOQ</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => (
              <tr key={line.id} className="border-t border-border">
                <td className="px-3 py-2">
                  <p className="text-ink">{line.description}</p>
                  {line.specification && <p className="text-xs text-ink-faint">{line.specification}</p>}
                </td>
                <td className="px-3 py-2 tabular-nums text-ink-muted">
                  {line.qty} {line.uom}
                </td>
                <td className="px-3 py-2">
                  <Input
                    type="number"
                    step="0.01"
                    className="w-28"
                    value={lineValues[line.id]?.unitPrice ?? ""}
                    onChange={(e) => setLineValue(line.id, "unitPrice", e.target.value)}
                  />
                </td>
                <td className="px-3 py-2">
                  <Input
                    type="number"
                    className="w-24"
                    value={lineValues[line.id]?.leadTimeDays ?? ""}
                    onChange={(e) => setLineValue(line.id, "leadTimeDays", e.target.value)}
                  />
                </td>
                <td className="px-3 py-2">
                  <Input
                    type="number"
                    className="w-24"
                    value={lineValues[line.id]?.moq ?? ""}
                    onChange={(e) => setLineValue(line.id, "moq", e.target.value)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Button type="button" onClick={handleSubmit} disabled={submitMutation.isPending} className="w-full">
        {submitMutation.isPending ? "Submitting..." : "Submit quotation"}
      </Button>
    </div>
  )
}
