"use client"

import Link from "next/link"
import { Pencil, Plus } from "lucide-react"

import { useCustomer } from "@/hooks/use-sales"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
import { DetailGrid } from "@/components/forms/detail-grid"
import { SALES_INVOICE_STATUS_CONFIG, SALES_ORDER_STATUS_CONFIG } from "@/lib/status-config"
import { formatDate, formatMoney, paymentTermsLabel } from "@/lib/commerce"

export function CustomerDetailView({ id }: { id: string }) {
  const { data: c } = useCustomer(id)
  const limit = c.creditLimit ? Number(c.creditLimit) : null
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-ink">{c.name}</h2>
          <p className="mt-1 text-sm text-ink-muted">
            {[c.city, c.country].filter(Boolean).join(", ")} · Outstanding {formatMoney(c.outstandingBase, c.baseCurrency)}
            {limit !== null && ` of ${formatMoney(limit, c.baseCurrency)} credit limit`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" render={<Link href={`/dashboard/sales/customers/${id}/edit`} />} nativeButton={false}>
            <Pencil className="size-4" /> Edit
          </Button>
          <Button size="sm" render={<Link href={`/dashboard/sales/orders/new?customerId=${id}`} />} nativeButton={false}>
            <Plus className="size-4" /> New order
          </Button>
        </div>
      </div>

      {limit !== null && c.outstandingBase > limit && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-2 text-sm text-destructive">
          Over credit limit by {formatMoney(c.outstandingBase - limit, c.baseCurrency)}.
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Details</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailGrid
            items={[
              { label: "Legal name", value: c.legalName },
              { label: "Code", value: c.code },
              { label: "Tax / VAT ID", value: c.taxId },
              { label: "Address", value: [c.address, c.postalCode, c.city, c.country].filter(Boolean).join(", ") },
              { label: "Delivery address", value: c.shippingAddress },
              { label: "Contact", value: [c.contactName, c.email, c.phone].filter(Boolean).join(" · ") || null },
              { label: "Website", value: c.website },
              { label: "Currency", value: c.currency },
              { label: "Payment terms", value: paymentTermsLabel(c.paymentTerms) },
              { label: "Incoterm", value: c.incoterm },
              { label: "Status", value: c.status.replace("_", " ").toLowerCase() },
              { label: "Notes", value: c.notes },
            ]}
          />
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Sales orders</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            {c.salesOrders.length === 0 && <p className="text-ink-faint">No orders yet.</p>}
            {c.salesOrders.map((o) => {
              const s = SALES_ORDER_STATUS_CONFIG[o.status] ?? { label: o.status, tone: "faint" as const }
              return (
                <Link key={o.id} href={`/dashboard/sales/orders/${o.id}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-muted">
                  <span className="text-ink">{o.orderNumber}</span>
                  <span className="flex items-center gap-2 text-ink-muted">
                    {formatDate(o.orderDate)} <StatusBadge label={s.label} tone={s.tone} />
                  </span>
                </Link>
              )
            })}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Invoices</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            {c.salesInvoices.length === 0 && <p className="text-ink-faint">No invoices yet.</p>}
            {c.salesInvoices.map((i) => {
              const s = SALES_INVOICE_STATUS_CONFIG[i.status] ?? { label: i.status, tone: "faint" as const }
              return (
                <Link key={i.id} href={`/dashboard/sales/invoices/${i.id}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-muted">
                  <span className="text-ink">{i.invoiceNumber}</span>
                  <span className="flex items-center gap-2 text-ink-muted">
                    {formatMoney(i.total, i.currency)} <StatusBadge label={s.label} tone={s.tone} />
                  </span>
                </Link>
              )
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
