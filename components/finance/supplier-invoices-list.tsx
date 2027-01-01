"use client"

import { useMemo } from "react"
import Link from "next/link"
import { useSupplierInvoices } from "@/hooks/use-finance"
import { StatusBadge } from "@/components/status-badge"
import { SUPPLIER_INVOICE_STATUS_CONFIG } from "@/lib/status-config"
import { formatDate, formatMoney, round2 } from "@/lib/commerce"

export function SupplierInvoicesList() {
  const { data } = useSupplierInvoices()
  // eslint-disable-next-line react-hooks/purity
  const now = useMemo(() => Date.now(), [])

  if (data.invoices.length === 0) {
    return <p className="text-sm text-ink-faint">No supplier invoices recorded yet.</p>
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <th className="px-4 py-3">Invoice #</th>
            <th className="px-4 py-3">Supplier</th>
            <th className="px-4 py-3">PO</th>
            <th className="px-4 py-3">Invoice date</th>
            <th className="px-4 py-3 text-right">Total</th>
            <th className="px-4 py-3 text-right">Outstanding</th>
            <th className="px-4 py-3">Due</th>
            <th className="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {data.invoices.map((inv) => {
            const isCredit = inv.type === "CREDIT_NOTE"
            const outstanding = isCredit ? 0 : round2(Number(inv.amount) - Number(inv.withholdingTaxAmount ?? 0) - Number(inv.amountPaid))
            const overdue = !isCredit && outstanding > 0 && inv.status !== "CANCELLED" && inv.dueDate && new Date(inv.dueDate).getTime() < now
            const config = SUPPLIER_INVOICE_STATUS_CONFIG[inv.status] ?? { label: inv.status, tone: "faint" as const }
            return (
              <tr key={inv.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                <td className="px-4 py-3">
                  <Link href={`/dashboard/finance/invoices/${inv.id}`} className="font-medium text-ink hover:text-brand">
                    {inv.invoiceNumber}
                  </Link>
                  {isCredit && <span className="ml-2 text-xs text-ink-faint">Credit note</span>}
                </td>
                <td className="px-4 py-3 text-ink-muted">{inv.supplier.name}</td>
                <td className="px-4 py-3 text-ink-muted">
                  {inv.po ? (
                    <Link href={`/dashboard/procurement/purchase-orders/${inv.po.id}`} className="hover:text-brand">
                      {inv.po.poNumber}
                    </Link>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-3 text-ink-muted">{formatDate(inv.invoiceDate ?? inv.createdAt)}</td>
                <td className="px-4 py-3 text-right tabular-nums text-ink-muted">
                  {isCredit ? "-" : ""}
                  {formatMoney(inv.amount, inv.currency)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-ink">{outstanding > 0 ? formatMoney(outstanding, inv.currency) : "—"}</td>
                <td className="px-4 py-3 text-ink-muted">
                  {inv.dueDate ? formatDate(inv.dueDate) : "—"}
                  {overdue && <StatusBadge label="Overdue" tone="danger" className="ml-2" />}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge label={config.label} tone={config.tone} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
