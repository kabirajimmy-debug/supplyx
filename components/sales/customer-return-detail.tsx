"use client"

import Link from "next/link"
import { toast } from "sonner"

import { useCustomerReturn, useCustomerReturnAction } from "@/hooks/use-returns"
import { CUSTOMER_RETURN_STATUS_CONFIG } from "@/lib/status-config"
import { formatDate, formatMoney } from "@/lib/commerce"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"

export function CustomerReturnDetailView({ id }: { id: string }) {
  const { data: r } = useCustomerReturn(id)
  const act = useCustomerReturnAction(id)
  const s = CUSTOMER_RETURN_STATUS_CONFIG[r.status] ?? { label: r.status, tone: "faint" as const }

  async function run(action: "receive" | "credit" | "cancel") {
    if (action === "cancel" && !window.confirm("Cancel this return?")) return
    try {
      const res = await act.mutateAsync(action)
      toast.success(action === "receive" ? "Goods received back into stock" : action === "credit" ? `Draft credit note ${res.invoiceNumber} created` : "Return cancelled")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong")
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-bold text-ink">{r.returnNumber}</h2>
            <StatusBadge label={s.label} tone={s.tone} />
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            <Link href={`/dashboard/sales/customers/${r.customer.id}`} className="hover:text-brand">
              {r.customer.name}
            </Link>{" "}
            · order{" "}
            <Link href={`/dashboard/sales/orders/${r.salesOrder.id}`} className="hover:text-brand">
              {r.salesOrder.orderNumber}
            </Link>{" "}
            · back to {r.warehouse.name}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {r.status === "REQUESTED" && (
            <>
              <Button size="sm" onClick={() => run("receive")} disabled={act.isPending}>
                Receive goods
              </Button>
              <Button size="sm" variant="outline" onClick={() => run("cancel")} disabled={act.isPending}>
                Cancel
              </Button>
            </>
          )}
          {r.status !== "CANCELLED" && !r.creditNote && (
            <Button size="sm" variant={r.status === "RECEIVED" ? "default" : "outline"} onClick={() => run("credit")} disabled={act.isPending}>
              Create credit note
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Items</CardTitle>
        </CardHeader>
        <CardContent>
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="py-1">Item</th>
                <th className="py-1 text-right">Qty</th>
                <th className="py-1 pl-4">Condition</th>
                <th className="py-1 pl-4">Lot</th>
              </tr>
            </thead>
            <tbody>
              {r.lines.map((l) => (
                <tr key={l.id} className="border-t border-border/60">
                  <td className="py-2 text-ink">{l.description}</td>
                  <td className="py-2 text-right tabular-nums text-ink">
                    {Number(l.qty)} {l.uom ?? ""}
                  </td>
                  <td className="py-2 pl-4">{l.condition === "DAMAGED" ? <StatusBadge label="Damaged, held" tone="danger" /> : <StatusBadge label="Resaleable" tone="success" />}</td>
                  <td className="py-2 pl-4 text-ink-muted">{l.lotNumber ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="grid gap-4 pt-6 text-sm sm:grid-cols-2">
          <div>
            <p className="text-ink-muted">Reason</p>
            <p className="text-ink">{r.reason}</p>
            {r.notes && <p className="mt-1 text-ink-muted">{r.notes}</p>}
          </div>
          <div>
            <p className="text-ink-muted">History</p>
            <p className="text-ink">
              Created {formatDate(r.createdAt)} by {r.createdBy.name}
            </p>
            {r.receivedAt && <p className="text-ink">Received {formatDate(r.receivedAt)}</p>}
            {r.creditNote && (
              <p className="text-ink">
                Credit note{" "}
                <Link href={`/dashboard/sales/invoices/${r.creditNote.id}`} className="text-brand hover:underline">
                  {r.creditNote.invoiceNumber}
                </Link>{" "}
                · {formatMoney(r.creditNote.total, r.creditNote.currency)} · {r.creditNote.status.toLowerCase()}
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
