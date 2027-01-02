"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Download, Pencil } from "lucide-react"

import { useInvoiceSalesOrder, useSalesOrder, useSalesOrderAction } from "@/hooks/use-sales"
import type { CompanyProfile } from "@/hooks/use-organization"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
import { DetailGrid } from "@/components/forms/detail-grid"
import { TotalsSummary } from "@/components/forms/line-items-editor"
import { SalesLinesTable } from "@/components/sales/sales-lines-table"
import { OrderFulfilmentCard } from "@/components/sales/order-fulfilment-card"
import { SALES_INVOICE_STATUS_CONFIG, SALES_ORDER_STATUS_CONFIG } from "@/lib/status-config"
import { documentTotals, formatDate, formatMoney, paymentTermsLabel } from "@/lib/commerce"
import { apiFetch, ApiError } from "@/lib/api-client"
import { buildCommercialPdf } from "@/lib/commercial-documents"
import { incotermText, salesOrderPdfDoc } from "@/lib/document-builders"
import { downloadBlob } from "@/lib/trade-documents"
import { EmailDocumentButton } from "@/components/documents/email-document-button"

export function SalesOrderDetailView({ id }: { id: string }) {
  const router = useRouter()
  const { data: o } = useSalesOrder(id)
  const action = useSalesOrderAction(id)
  const invoiceOrder = useInvoiceSalesOrder(id)
  const [downloading, setDownloading] = useState(false)
  const s = SALES_ORDER_STATUS_CONFIG[o.status] ?? { label: o.status, tone: "faint" as const }
  const totals = documentTotals(o.lines, { shipping: o.shippingCost })

  async function run(a: "confirm" | "ship" | "cancel", message: string) {
    try {
      const res = await action.mutateAsync({ action: a })
      toast.success(message)
      if (res.shortages?.length) {
        toast.warning(`Not enough stock to reserve everything: ${res.shortages.map((s) => `${s.description} (${s.reserved}/${s.needed})`).join(", ")}`, { duration: 10000 })
      }
    } catch (e) {
      const code = e instanceof ApiError ? e.code : undefined
      if (a === "confirm" && (code === "credit_limit" || code === "customer_on_hold")) {
        if (window.confirm(`${(e as Error).message}\n\nConfirm the order anyway?`)) {
          await action.mutateAsync({ action: a, overrideCreditLimit: true }).then(() => toast.success(message), (err) => toast.error(err.message))
        }
        return
      }
      toast.error(e instanceof Error ? e.message : "Something went wrong")
    }
  }

  async function createInvoice(type: "INVOICE" | "PROFORMA") {
    try {
      const inv = await invoiceOrder.mutateAsync(type)
      toast.success(type === "PROFORMA" ? "Proforma created" : "Draft invoice created")
      router.push(`/dashboard/sales/invoices/${inv.id}`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't create the invoice")
    }
  }

  async function buildPdf() {
    const org = await apiFetch<CompanyProfile>("/api/v1/settings/company")
    return { blob: await buildCommercialPdf(salesOrderPdfDoc(o, org)), fileName: `${o.orderNumber}.pdf` }
  }

  async function downloadPdf() {
    setDownloading(true)
    try {
      const { blob, fileName } = await buildPdf()
      downloadBlob(blob, fileName)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't build the PDF")
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-ink">{o.orderNumber}</h2>
            <StatusBadge label={s.label} tone={s.tone} />
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            <Link href={`/dashboard/sales/customers/${o.customerId}`} className="hover:text-brand">
              {o.customer.name}
            </Link>{" "}
            · {formatMoney(totals.total, o.currency)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={downloadPdf} disabled={downloading}>
            <Download className="size-4" /> {downloading ? "Preparing..." : "Order confirmation"}
          </Button>
          {o.status !== "CANCELLED" && (
            <EmailDocumentButton
              entityType="SalesOrder"
              entityId={o.id}
              defaultTo={[o.customer.email]}
              defaultSubject={`Order confirmation ${o.orderNumber}${o.customerReference ? ` (your PO ${o.customerReference})` : ""}`}
              defaultMessage={`Dear ${o.customer.contactName ?? o.customer.name},\n\nThank you for your order. Our confirmation ${o.orderNumber} is attached.\n\nKind regards.`}
              buildPdf={buildPdf}
            />
          )}
          {["DRAFT", "CONFIRMED"].includes(o.status) && (
            <Button size="sm" variant="outline" render={<Link href={`/dashboard/sales/orders/${id}/edit`} />} nativeButton={false}>
              <Pencil className="size-4" /> Edit
            </Button>
          )}
          {o.status !== "CANCELLED" && (
            <Button size="sm" variant="outline" onClick={() => createInvoice("PROFORMA")} disabled={invoiceOrder.isPending}>
              Proforma
            </Button>
          )}
          {o.status === "DRAFT" && (
            <Button size="sm" onClick={() => run("confirm", "Order confirmed")} disabled={action.isPending}>
              Confirm
            </Button>
          )}
          {o.status === "CONFIRMED" && !o.lines.some((l) => l.productId) && (
            <Button size="sm" variant="outline" onClick={() => run("ship", "Marked as delivered")} disabled={action.isPending}>
              Mark delivered
            </Button>
          )}
          {["CONFIRMED", "PARTIALLY_SHIPPED", "SHIPPED"].includes(o.status) && (
            <Button size="sm" onClick={() => createInvoice("INVOICE")} disabled={invoiceOrder.isPending}>
              Create invoice
            </Button>
          )}
          {["DRAFT", "CONFIRMED"].includes(o.status) && (
            <Button size="sm" variant="destructive" onClick={() => run("cancel", "Order cancelled")} disabled={action.isPending}>
              Cancel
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
              { label: "Customer", value: `${o.customer.name} (${o.customer.country})` },
              { label: "Customer PO", value: o.customerReference },
              { label: "Order date", value: formatDate(o.orderDate) },
              { label: "Delivery by", value: o.requestedDeliveryDate ? formatDate(o.requestedDeliveryDate) : null },
              { label: "Incoterms", value: incotermText(o.incoterm, o.incotermLocation) },
              { label: "Payment terms", value: paymentTermsLabel(o.paymentTerms) },
              { label: "Currency", value: o.currency },
              { label: "Exchange rate", value: o.exchangeRate && Number(o.exchangeRate) !== 1 ? `1 ${o.currency} = ${Number(o.exchangeRate).toPrecision(6)} (base)` : null },
              { label: "Ship from", value: o.shipFromWarehouse?.name },
              { label: "Deliver to", value: o.shippingAddress },
              { label: "Notes", value: o.notes },
            ]}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Lines</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 p-0 pb-6">
          <SalesLinesTable lines={o.lines} />
          <div className="flex justify-end px-4">
            <TotalsSummary totals={totals} currency={o.currency} />
          </div>
        </CardContent>
      </Card>

      {o.status !== "CANCELLED" && <OrderFulfilmentCard order={o} />}

      {o.invoices.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Invoices</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            {o.invoices.map((i) => {
              const st = SALES_INVOICE_STATUS_CONFIG[i.status] ?? { label: i.status, tone: "faint" as const }
              return (
                <Link key={i.id} href={`/dashboard/sales/invoices/${i.id}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-muted">
                  <span className="text-ink">
                    {i.invoiceNumber} {i.type === "PROFORMA" && <span className="text-xs text-ink-faint">proforma</span>}
                  </span>
                  <span className="flex items-center gap-2 text-ink-muted">
                    {formatMoney(i.total, i.currency)} <StatusBadge label={st.label} tone={st.tone} />
                  </span>
                </Link>
              )
            })}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
