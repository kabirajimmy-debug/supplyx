"use client"

import Link from "next/link"
import { toast } from "sonner"
import { Paperclip, Pencil } from "lucide-react"

import {
  useCancelSupplierInvoice,
  useDeleteSupplierPayment,
  useRecordSupplierPayment,
  useSupplierInvoice,
} from "@/hooks/use-finance"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
import { DetailGrid } from "@/components/forms/detail-grid"
import { TotalsSummary } from "@/components/forms/line-items-editor"
import { PaymentForm, PaymentsTable } from "@/components/finance/payment-form"
import { SUPPLIER_INVOICE_STATUS_CONFIG } from "@/lib/status-config"
import { documentTotals, formatDate, formatMoney, lineAmounts, paymentTermsLabel, round2 } from "@/lib/commerce"

export function SupplierInvoiceDetailView({ id }: { id: string }) {
  const { data: inv } = useSupplierInvoice(id)
  const pay = useRecordSupplierPayment(id)
  const removePayment = useDeleteSupplierPayment(id)
  const cancel = useCancelSupplierInvoice(id)
  const config = SUPPLIER_INVOICE_STATUS_CONFIG[inv.status] ?? { label: inv.status, tone: "faint" as const }
  const isCredit = inv.type === "CREDIT_NOTE"

  const hasLines = inv.lines.length > 0
  const totals = hasLines
    ? documentTotals(inv.lines, { shipping: inv.shippingAmount, withholdingPercent: inv.withholdingTaxPercent })
    : null
  const withholding = Number(inv.withholdingTaxAmount ?? 0)
  const credited = inv.creditNotes.filter((c) => c.status !== "CANCELLED").reduce((s, c) => s + Number(c.amount), 0)
  const outstanding = round2(Number(inv.amount) - withholding - credited - Number(inv.amountPaid))
  const overdue = inv.dueDate && outstanding > 0 && !isCredit && new Date(inv.dueDate) < new Date()
  const editable = inv.payments.length === 0 && ["PENDING", "MATCHED", "MISMATCHED"].includes(inv.status)
  const s = inv.supplier

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-bold text-ink">
              {isCredit ? "Credit note " : "Invoice "}
              {inv.invoiceNumber}
            </h2>
            <StatusBadge label={config.label} tone={config.tone} />
            {overdue && <StatusBadge label="Overdue" tone="danger" />}
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            {s.name} · {formatMoney(inv.amount, inv.currency)}
            {!isCredit && outstanding > 0 && ` · ${formatMoney(outstanding, inv.currency)} outstanding`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {inv.fileUrl && (
            <Button size="sm" variant="outline" render={<a href={inv.fileUrl} target="_blank" rel="noreferrer" />} nativeButton={false}>
              <Paperclip className="size-4" /> {inv.fileName ?? "Attachment"}
            </Button>
          )}
          {editable && (
            <Button size="sm" variant="outline" render={<Link href={`/dashboard/finance/invoices/${id}/edit`} />} nativeButton={false}>
              <Pencil className="size-4" /> Edit
            </Button>
          )}
          {editable && (
            <Button
              size="sm"
              variant="destructive"
              disabled={cancel.isPending}
              onClick={() => cancel.mutateAsync().then(() => toast.success("Invoice cancelled"), (e) => toast.error(e.message))}
            >
              Cancel invoice
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Details</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailGrid
            items={[
              { label: "Supplier", value: `${s.name} (${s.country})` },
              { label: "Supplier tax ID", value: inv.supplierTaxId ?? s.taxId },
              { label: "Your tax ID", value: inv.buyerTaxId },
              { label: "Invoice date", value: inv.invoiceDate ? formatDate(inv.invoiceDate) : null },
              { label: "Date of supply", value: inv.supplyDate ? formatDate(inv.supplyDate) : null },
              { label: "Received", value: inv.receivedDate ? formatDate(inv.receivedDate) : null },
              { label: "Payment terms", value: paymentTermsLabel(inv.paymentTerms) },
              { label: "Due date", value: inv.dueDate ? formatDate(inv.dueDate) : null },
              { label: "Exchange rate", value: inv.exchangeRate && Number(inv.exchangeRate) !== 1 ? `1 ${inv.currency} = ${Number(inv.exchangeRate).toPrecision(6)} (base)` : null },
              {
                label: "Purchase order",
                value: inv.po ? (
                  <Link className="hover:text-brand" href={`/dashboard/procurement/purchase-orders/${inv.po.id}`}>
                    {inv.po.poNumber} (view 3-way match)
                  </Link>
                ) : null,
              },
              {
                label: "Credits invoice",
                value: inv.creditedInvoice ? (
                  <Link className="hover:text-brand" href={`/dashboard/finance/invoices/${inv.creditedInvoice.id}`}>
                    {inv.creditedInvoice.invoiceNumber}
                  </Link>
                ) : null,
              },
              {
                label: "Pay to",
                value: [s.bankName, s.bankAccountName, s.bankAccountNumber, s.bankIban && `IBAN ${s.bankIban}`, s.bankSwiftCode && `SWIFT ${s.bankSwiftCode}`]
                  .filter(Boolean)
                  .join(" · ") || null,
              },
              { label: "Fiscal Document Number", value: inv.fiscalDocumentNumber },
              { label: "Verification code", value: inv.fiscalVerificationCode },
              { label: "Fiscal device", value: inv.fiscalDeviceNumber },
              { label: "Notes", value: inv.notes },
            ]}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Lines</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 p-0 pb-6">
          {hasLines ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3 text-right">Qty</th>
                    <th className="px-4 py-3 text-right">Unit price</th>
                    <th className="px-4 py-3 text-right">Disc.</th>
                    <th className="px-4 py-3 text-right">Tax</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3">PO check</th>
                  </tr>
                </thead>
                <tbody>
                  {inv.lines.map((l) => {
                    const po = l.poLine
                    const priceOff = po && Number(po.unitPrice) > 0 && Math.abs(Number(l.unitPrice) - Number(po.unitPrice)) / Number(po.unitPrice) > 0.02
                    const overReceived = po && Number(l.qty) > Number(po.receivedQty)
                    return (
                      <tr key={l.id} className="border-b border-border last:border-0">
                        <td className="px-4 py-3 text-ink">{l.description ?? po?.description ?? "—"}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-ink-muted">
                          {Number(l.qty)} {l.uom ?? ""}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-ink-muted">{Number(l.unitPrice).toFixed(2)}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-ink-muted">{l.discountPercent ? `${Number(l.discountPercent)}%` : "—"}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-ink-muted">{l.taxRatePercent ? `${Number(l.taxRatePercent)}%` : "—"}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-ink">{lineAmounts(l).net.toFixed(2)}</td>
                        <td className="px-4 py-3 text-xs">
                          {!po ? (
                            <span className="text-ink-faint">—</span>
                          ) : priceOff || overReceived ? (
                            <span className="text-destructive">
                              {priceOff && `PO price ${Number(po.unitPrice).toFixed(2)}`}
                              {priceOff && overReceived && " · "}
                              {overReceived && `only ${Number(po.receivedQty)} received`}
                            </span>
                          ) : (
                            <span className="text-success">OK</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="px-6 text-sm text-ink-faint">No line detail was captured for this invoice.</p>
          )}
          {totals && (
            <div className="flex justify-end px-4">
              <TotalsSummary totals={totals} currency={inv.currency} showWithholding />
            </div>
          )}
        </CardContent>
      </Card>

      {!isCredit && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Payments</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2 text-sm sm:grid-cols-4">
              <Stat label="Invoice total" value={formatMoney(inv.amount, inv.currency)} />
              <Stat label="Withholding tax" value={formatMoney(withholding, inv.currency)} />
              <Stat label="Credit notes" value={formatMoney(credited, inv.currency)} />
              <Stat label="Outstanding" value={formatMoney(Math.max(outstanding, 0), inv.currency)} strong />
            </div>
            <PaymentsTable
              payments={inv.payments}
              onDelete={(pid) => removePayment.mutateAsync(pid).then(() => toast.success("Payment removed"), (e) => toast.error(e.message))}
            />
            {outstanding > 0 && inv.status !== "CANCELLED" && (
              <PaymentForm currency={inv.currency} outstanding={outstanding} onSubmit={(d) => pay.mutateAsync(d)} pending={pay.isPending} />
            )}
          </CardContent>
        </Card>
      )}

      {inv.creditNotes.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Credit notes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            {inv.creditNotes.map((c) => (
              <Link key={c.id} href={`/dashboard/finance/invoices/${c.id}`} className="flex justify-between rounded-lg px-2 py-1.5 hover:bg-muted">
                <span className="text-ink">{c.invoiceNumber}</span>
                <span className="text-ink-muted">
                  {formatMoney(c.amount, inv.currency)} · {c.status.toLowerCase()}
                </span>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="rounded-lg border border-border px-3 py-2">
      <p className="text-xs text-ink-muted">{label}</p>
      <p className={`tabular-nums ${strong ? "font-semibold text-ink" : "text-ink"}`}>{value}</p>
    </div>
  )
}
