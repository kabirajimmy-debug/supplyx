"use client"

import Link from "next/link"
import { useSupplierInvoices } from "@/hooks/use-finance"

export function SupplierInvoicesList() {
  const { data } = useSupplierInvoices()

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
            <th className="px-4 py-3">Amount</th>
            <th className="px-4 py-3">Due</th>
          </tr>
        </thead>
        <tbody>
          {data.invoices.map((inv) => (
            <tr key={inv.id} className="border-b border-border last:border-0">
              <td className="px-4 py-3 font-medium text-ink">{inv.invoiceNumber}</td>
              <td className="px-4 py-3 text-ink-muted">{inv.supplier.name}</td>
              <td className="px-4 py-3 text-ink-muted">
                {inv.po ? (
                  <Link href="/dashboard/procurement/purchase-orders" className="hover:text-brand">
                    {inv.po.poNumber} (view 3-way match)
                  </Link>
                ) : (
                  "—"
                )}
              </td>
              <td className="px-4 py-3 tabular-nums text-ink-muted">
                {inv.currency} {inv.amount}
              </td>
              <td className="px-4 py-3 text-ink-muted">{inv.dueDate ? new Date(inv.dueDate).toLocaleDateString() : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
