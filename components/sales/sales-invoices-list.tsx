"use client"

import { useMemo } from "react"
import Link from "next/link"
import { Receipt } from "lucide-react"

import { useSalesInvoices } from "@/hooks/use-sales"
import { EmptyState } from "@/components/empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { SALES_INVOICE_STATUS_CONFIG } from "@/lib/status-config"
import { formatDate, formatMoney, round2 } from "@/lib/commerce"

const TYPE_LABEL: Record<string, string> = { PROFORMA: "Proforma", CREDIT_NOTE: "Credit note" }

export function SalesInvoicesList() {
  const { data } = useSalesInvoices()
  // eslint-disable-next-line react-hooks/purity
  const now = useMemo(() => Date.now(), [])
  if (data.salesInvoices.length === 0) {
    return (
      <EmptyState
        icon={Receipt}
        title="No invoices yet"
        description="Create an invoice from a sales order, or directly."
        action={
          <Button render={<Link href="/dashboard/sales/invoices/new" />} nativeButton={false}>
            New invoice
          </Button>
        }
      />
    )
  }
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <th className="px-4 py-3">Number</th>
            <th className="px-4 py-3">Customer</th>
            <th className="px-4 py-3">Date</th>
            <th className="px-4 py-3 text-right">Total</th>
            <th className="px-4 py-3 text-right">Outstanding</th>
            <th className="px-4 py-3">Due</th>
            <th className="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {data.salesInvoices.map((i) => {
            const s = SALES_INVOICE_STATUS_CONFIG[i.status] ?? { label: i.status, tone: "faint" as const }
            const open = i.type === "INVOICE" && ["ISSUED", "PARTIALLY_PAID"].includes(i.status)
            const outstanding = open ? round2(Number(i.total) - Number(i.amountPaid)) : 0
            const overdue = open && i.dueDate && new Date(i.dueDate).getTime() < now
            return (
              <tr key={i.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                <td className="px-4 py-3">
                  <Link href={`/dashboard/sales/invoices/${i.id}`} className="font-medium text-ink hover:text-brand">
                    {i.invoiceNumber}
                  </Link>
                  {TYPE_LABEL[i.type] && <span className="ml-2 text-xs text-ink-faint">{TYPE_LABEL[i.type]}</span>}
                </td>
                <td className="px-4 py-3 text-ink-muted">{i.customer.name}</td>
                <td className="px-4 py-3 text-ink-muted">{formatDate(i.issueDate)}</td>
                <td className="px-4 py-3 text-right tabular-nums text-ink-muted">
                  {i.type === "CREDIT_NOTE" ? "-" : ""}
                  {formatMoney(i.total, i.currency)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-ink">{outstanding > 0 ? formatMoney(outstanding, i.currency) : "—"}</td>
                <td className="px-4 py-3 text-ink-muted">
                  {i.dueDate ? formatDate(i.dueDate) : "—"}
                  {overdue && <StatusBadge label="Overdue" tone="danger" className="ml-2" />}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge label={s.label} tone={s.tone} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
