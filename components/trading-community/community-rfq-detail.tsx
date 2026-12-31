"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Building2, MapPin } from "lucide-react"

import { useCommunityRfq, useSubmitCommunityQuote, type CommunityQuoteLineInput } from "@/hooks/use-trading-community"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { ApiError } from "@/lib/api-client"

export function CommunityRfqDetail({ id }: { id: string }) {
  const router = useRouter()
  const { data: rfq } = useCommunityRfq(id)
  const submitMutation = useSubmitCommunityQuote(id)

  const [currency, setCurrency] = useState("USD")
  const [validUntil, setValidUntil] = useState("")
  const [prices, setPrices] = useState<Record<string, string>>({})

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const lines: CommunityQuoteLineInput[] = rfq.lines.map((line) => ({
      rfqLineId: line.id,
      unitPrice: Number(prices[line.id] || 0),
    }))

    if (lines.some((l) => !l.unitPrice)) {
      toast.error("Enter a price for every line")
      return
    }

    try {
      await submitMutation.mutateAsync({ currency, validUntil: validUntil || undefined, lines })
      toast.success("Quotation submitted")
      router.push("/dashboard/trading-community/quotations")
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Couldn't submit quotation")
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{rfq.title}</CardTitle>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-ink-faint">
            <span className="inline-flex items-center gap-1">
              <Building2 className="size-3.5" /> {rfq.org.name}
            </span>
            {rfq.org.country && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" /> {rfq.org.country}
              </span>
            )}
            {rfq.dueDate && <span>Due {new Date(rfq.dueDate).toLocaleDateString()}</span>}
          </div>
        </CardHeader>
        <CardContent>
          {rfq.deliveryLocation && (
            <p className="mb-3 text-sm text-ink-muted">Delivery location: {rfq.deliveryLocation}</p>
          )}
          <div className="rounded-lg border border-border">
            {rfq.lines.map((line, i) => (
              <div key={line.id} className={`px-4 py-3 text-sm ${i > 0 ? "border-t border-border" : ""}`}>
                <p className="font-medium text-ink">{line.description}</p>
                <p className="text-ink-faint">
                  {line.qty} {line.uom}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Submit a quotation</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="quote-currency">Currency</Label>
                <Input id="quote-currency" value={currency} onChange={(e) => setCurrency(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="quote-valid-until">Valid until</Label>
                <Input id="quote-valid-until" type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
              </div>
            </div>

            <div className="space-y-3">
              {rfq.lines.map((line) => (
                <div key={line.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
                  <div>
                    <p className="text-sm font-medium text-ink">{line.description}</p>
                    <p className="text-xs text-ink-faint">
                      {line.qty} {line.uom}
                    </p>
                  </div>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    className="w-36"
                    placeholder="Unit price"
                    value={prices[line.id] ?? ""}
                    onChange={(e) => setPrices((p) => ({ ...p, [line.id]: e.target.value }))}
                    required
                  />
                </div>
              ))}
            </div>

            <Button type="submit" disabled={submitMutation.isPending}>
              {submitMutation.isPending ? "Submitting..." : "Submit quotation"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
