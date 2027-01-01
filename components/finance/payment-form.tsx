"use client"

import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { PAYMENT_METHODS, formatDate, formatMoney, paymentMethodLabel } from "@/lib/commerce"
import type { PaymentInput } from "@/lib/validations/commerce"
import type { PaymentRow } from "@/hooks/use-finance"

/** Record a payment (full or partial) against an invoice. Shared by supplier and sales invoices. */
export function PaymentForm({
  currency,
  outstanding,
  onSubmit,
  pending,
}: {
  currency: string
  outstanding: number
  onSubmit: (data: PaymentInput) => Promise<unknown>
  pending: boolean
}) {
  const [amount, setAmount] = useState(outstanding > 0 ? outstanding.toFixed(2) : "")
  const [paidAt, setPaidAt] = useState(() => new Date().toISOString().slice(0, 10))
  const [method, setMethod] = useState<string>("BANK_TRANSFER")
  const [reference, setReference] = useState("")

  async function save(e: React.FormEvent) {
    e.preventDefault()
    const value = Number(amount)
    if (!(value > 0)) {
      toast.error("Enter an amount above zero")
      return
    }
    try {
      await onSubmit({ amount: value, paidAt, method: method as PaymentInput["method"], reference: reference || undefined })
      toast.success("Payment recorded")
      setReference("")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't record the payment")
    }
  }

  return (
    <form onSubmit={save} className="grid gap-3 sm:grid-cols-[1fr_1fr_1.2fr_1.2fr_auto] sm:items-end">
      <div className="space-y-1.5">
        <Label htmlFor="pay-amount">Amount ({currency})</Label>
        <Input id="pay-amount" type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="pay-date">Paid on</Label>
        <Input id="pay-date" type="date" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label>Method</Label>
        <Select value={method} onValueChange={(v) => v && setMethod(v)}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAYMENT_METHODS.map((m) => (
              <SelectItem key={m.code} value={m.code}>
                {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="pay-ref">Reference</Label>
        <Input id="pay-ref" placeholder="Bank / SWIFT reference" value={reference} onChange={(e) => setReference(e.target.value)} />
      </div>
      <Button type="submit" disabled={pending}>
        Record payment
      </Button>
    </form>
  )
}

export function PaymentsTable({ payments, onDelete }: { payments: PaymentRow[]; onDelete?: (id: string) => void }) {
  if (payments.length === 0) return <p className="text-sm text-ink-faint">No payments recorded yet.</p>
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <th className="px-4 py-2">Date</th>
            <th className="px-4 py-2">Method</th>
            <th className="px-4 py-2">Reference</th>
            <th className="px-4 py-2 text-right">Amount</th>
            <th className="px-4 py-2">Recorded by</th>
            {onDelete && <th className="px-4 py-2" />}
          </tr>
        </thead>
        <tbody>
          {payments.map((p) => (
            <tr key={p.id} className="border-b border-border last:border-0">
              <td className="px-4 py-2 text-ink">{formatDate(p.paidAt)}</td>
              <td className="px-4 py-2 text-ink-muted">{paymentMethodLabel(p.method)}</td>
              <td className="px-4 py-2 text-ink-muted">{p.reference ?? "—"}</td>
              <td className="px-4 py-2 text-right tabular-nums text-ink">{formatMoney(p.amount, p.currency)}</td>
              <td className="px-4 py-2 text-ink-muted">{p.recordedByName ?? "—"}</td>
              {onDelete && (
                <td className="px-4 py-2 text-right">
                  <Button size="sm" variant="ghost" onClick={() => onDelete(p.id)}>
                    Remove
                  </Button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
