"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ArrowRightLeft, ChevronDown, Download, Pencil, Plus, Send } from "lucide-react"

import { useConvertProforma, useDeleteCustomerPayment, useRecordCustomerPayment, useSalesInvoice, useSalesInvoiceAction } from "@/hooks/use-sales"
import { useCompanyProfile, type CompanyProfile } from "@/hooks/use-organization"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { StatusBadge } from "@/components/status-badge"
import { DetailGrid } from "@/components/forms/detail-grid"
import { TotalsSummary } from "@/components/forms/line-items-editor"
import { PaymentForm, PaymentsTable } from "@/components/finance/payment-form"
import { SalesLinesTable } from "@/components/sales/sales-lines-table"
import { SALES_INVOICE_STATUS_CONFIG } from "@/lib/status-config"
import { documentTotals, formatDate, formatMoney, paymentTermsLabel, round2 } from "@/lib/commerce"
import { apiFetch } from "@/lib/api-client"
import { buildCommercialPdf } from "@/lib/commercial-documents"
import { EmailDocumentButton } from "@/components/documents/email-document-button"
import { incotermText, salesInvoicePdfDoc } from "@/lib/document-builders"
import { downloadBlob } from "@/lib/trade-documents"
import { buildEfrisInvoicePdf, usesEfrisLayout } from "@/lib/efris-invoice"
import { FiscalDetailsCard } from "@/components/sales/fiscal-details-card"
import { MobileMoneyCard } from "@/components/sales/mobile-money-card"
import { useEfrisSettings, useSubmitToEfris } from "@/hooks/use-connectors"

const TITLES: Record<string, string> = { INVOICE: "Invoice", PROFORMA: "Proforma", CREDIT_NOTE: "Credit note" }

export function SalesInvoiceDetailView({ id }: { id: string }) {
  const { data: inv } = useSalesInvoice(id)
  const action = useSalesInvoiceAction(id)
  const convert = useConvertProforma(id)
  const router = useRouter()
  const { data: org } = useCompanyProfile()
  const pay = useRecordCustomerPayment(id)
  const removePayment = useDeleteCustomerPayment(id)
  const [downloading, setDownloading] = useState(false)
  const { data: efris } = useEfrisSettings()
  const sendToEfris = useSubmitToEfris(id)
  const efrisOn = !!efris?.settings?.enabled
  const s = SALES_INVOICE_STATUS_CONFIG[inv.status] ?? { label: inv.status, tone: "faint" as const }
  const totals = documentTotals(inv.lines, { shipping: inv.shippingAmount })
  const credited = inv.creditNotes.filter((c) => ["ISSUED", "PAID", "PARTIALLY_PAID"].includes(c.status)).reduce((sum, c) => sum + Number(c.total), 0)
  const outstanding = round2(Number(inv.total) - credited - Number(inv.amountPaid))
  const open = inv.type === "INVOICE" && ["ISSUED", "PARTIALLY_PAID"].includes(inv.status)
  // eslint-disable-next-line react-hooks/purity
  const overdue = open && inv.dueDate && new Date(inv.dueDate).getTime() < Date.now()

  async function run(a: "issue" | "void", message: string) {
    if (a === "void" && !window.confirm("Void this document? Its number is kept for the record and it can't be reissued.")) return
    try {
      const res = await action.mutateAsync(a)
      if (res?.efrisError) toast.warning(`Issued with internal references; URA EFRIS didn't accept it: ${res.efrisError}`, { duration: 12000 })
      else toast.success(message)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong")
    }
  }

  async function submitEfris() {
    try {
      await sendToEfris.mutateAsync()
      toast.success("Fiscalised with URA EFRIS")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "EFRIS submission failed", { duration: 12000 })
    }
  }

  async function convertToTaxInvoice() {
    try {
      const created = await convert.mutateAsync()
      toast.success(`Tax invoice ${created.invoiceNumber} created as a draft`)
      router.push(`/dashboard/sales/invoices/${created.id}`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't convert")
    }
  }

  async function buildPdf(format: "URA_EFRIS" | "STANDARD") {
    const org = await apiFetch<CompanyProfile>("/api/v1/settings/company")
    const blob = format === "URA_EFRIS" ? await buildEfrisInvoicePdf(inv, org) : await buildCommercialPdf(salesInvoicePdfDoc(inv, org))
    return { blob, fileName: `${inv.invoiceNumber}.pdf` }
  }

  async function downloadPdf(format: "URA_EFRIS" | "STANDARD") {
    setDownloading(true)
    try {
      const { blob, fileName } = await buildPdf(format)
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
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-bold text-ink">
              {TITLES[inv.type]} {inv.invoiceNumber}
            </h2>
            <StatusBadge label={s.label} tone={s.tone} />
            {overdue && <StatusBadge label="Overdue" tone="danger" />}
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            <Link href={`/dashboard/sales/customers/${inv.customerId}`} className="hover:text-brand">
              {inv.customer.name}
            </Link>{" "}
            · {formatMoney(inv.total, inv.currency)}
            {open && outstanding > 0 && ` · ${formatMoney(outstanding, inv.currency)} outstanding`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button size="sm" variant="outline" disabled={downloading} />}>
              <Download className="size-4" /> {downloading ? "Preparing..." : "PDF"} <ChevronDown className="size-3.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel>Choose a format</DropdownMenuLabel>
              {(usesEfrisLayout(org) ? (["URA_EFRIS", "STANDARD"] as const) : (["STANDARD", "URA_EFRIS"] as const)).map((f, i) => (
                <DropdownMenuItem key={f} onClick={() => downloadPdf(f)} className="flex-col items-start gap-0">
                  <span className="font-medium">
                    {f === "URA_EFRIS" ? "URA EFRIS format" : "Standard format"}
                    {i === 0 && <span className="ml-1.5 text-xs font-normal text-ink-faint">(default)</span>}
                  </span>
                  <span className="text-xs text-ink-muted">
                    {f === "URA_EFRIS" ? "Sections A–F, tax categories, QR code" : "Letterhead, bill/ship-to, bank details"}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          {inv.status !== "VOID" && (inv.status !== "DRAFT" || inv.type === "PROFORMA") && (
            <EmailDocumentButton
              entityType="SalesInvoice"
              entityId={inv.id}
              defaultTo={[inv.customer.email]}
              defaultSubject={`${TITLES[inv.type]} ${inv.invoiceNumber}`}
              defaultMessage={`Dear ${inv.customer.contactName ?? inv.customer.name},\n\nPlease find attached ${TITLES[inv.type].toLowerCase()} ${inv.invoiceNumber} for ${formatMoney(inv.total, inv.currency)}${inv.dueDate ? `, due on ${formatDate(inv.dueDate)}` : ""}.\n\nThank you for your business.`}
              buildPdf={() => buildPdf(usesEfrisLayout(org) ? "URA_EFRIS" : "STANDARD")}
            />
          )}
          {inv.type === "PROFORMA" && inv.status !== "VOID" && !inv.convertedTo && (
            <Button size="sm" onClick={convertToTaxInvoice} disabled={convert.isPending}>
              <ArrowRightLeft className="size-4" /> {convert.isPending ? "Converting..." : "Convert to tax invoice"}
            </Button>
          )}
          {inv.status === "DRAFT" && (
            <>
              <Button size="sm" variant="outline" render={<Link href={`/dashboard/sales/invoices/${id}/edit`} />} nativeButton={false}>
                <Pencil className="size-4" /> Edit
              </Button>
              <Button size="sm" onClick={() => run("issue", "Issued")} disabled={action.isPending}>
                Issue
              </Button>
            </>
          )}
          {efrisOn && inv.type === "INVOICE" && ["ISSUED", "PARTIALLY_PAID", "PAID"].includes(inv.status) && inv.fiscalSource !== "EFRIS" && (
            <Button size="sm" variant="outline" onClick={submitEfris} disabled={sendToEfris.isPending}>
              <Send className="size-4" /> {sendToEfris.isPending ? "Sending..." : "Send to EFRIS"}
            </Button>
          )}
          {inv.type === "INVOICE" && inv.status !== "DRAFT" && inv.status !== "VOID" && (
            <Button size="sm" variant="outline" render={<Link href={`/dashboard/sales/invoices/new?creditFor=${id}&customerId=${inv.customerId}`} />} nativeButton={false}>
              <Plus className="size-4" /> Credit note
            </Button>
          )}
          {inv.status !== "VOID" && inv.payments.length === 0 && (
            <Button size="sm" variant="destructive" onClick={() => run("void", "Voided")} disabled={action.isPending}>
              Void
            </Button>
          )}
        </div>
      </div>

      {inv.type === "PROFORMA" && (
        <p className="rounded-lg border border-border bg-muted/40 px-4 py-2 text-sm text-ink-muted">
          {inv.convertedTo ? (
            <>
              Converted to tax invoice{" "}
              <Link href={`/dashboard/sales/invoices/${inv.convertedTo.id}`} className="font-medium text-brand hover:underline">
                {inv.convertedTo.invoiceNumber}
              </Link>
              .
            </>
          ) : (
            <>
              A proforma is a quotation, not a tax invoice. When the customer accepts, click <span className="font-medium text-ink">Convert to tax invoice</span>: it
              copies the customer and lines into a new INV- invoice.
            </>
          )}
        </p>
      )}
      {inv.convertedFrom && (
        <p className="rounded-lg border border-border bg-muted/40 px-4 py-2 text-sm text-ink-muted">
          Created from proforma{" "}
          <Link href={`/dashboard/sales/invoices/${inv.convertedFrom.id}`} className="font-medium text-brand hover:underline">
            {inv.convertedFrom.invoiceNumber}
          </Link>
          .
        </p>
      )}

      {inv.status === "DRAFT" && (
        <p className="rounded-lg border border-border bg-muted/40 px-4 py-2 text-sm text-ink-muted">
          This is a draft. Check it, then click <span className="font-medium text-ink">Issue</span>. Issued invoices can&apos;t be edited; correct them with a credit note.
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Details</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailGrid
            items={[
              { label: "Customer", value: `${inv.customer.name} (${inv.customer.country})` },
              { label: "Customer tax ID", value: inv.buyerTaxId },
              { label: "Our tax ID", value: inv.sellerTaxId },
              { label: "Invoice date", value: formatDate(inv.issueDate) },
              { label: "Date of supply", value: inv.supplyDate ? formatDate(inv.supplyDate) : null },
              { label: "Due date", value: inv.dueDate ? formatDate(inv.dueDate) : null },
              { label: "Payment terms", value: paymentTermsLabel(inv.paymentTerms) },
              { label: "Customer reference", value: inv.customerReference },
              { label: "Incoterms", value: incotermText(inv.incoterm, inv.incotermLocation) },
              { label: "Exchange rate", value: inv.exchangeRate && Number(inv.exchangeRate) !== 1 ? `1 ${inv.currency} = ${Number(inv.exchangeRate).toPrecision(6)} (base)` : null },
              {
                label: "Sales order",
                value: inv.salesOrder ? (
                  <Link className="hover:text-brand" href={`/dashboard/sales/orders/${inv.salesOrder.id}`}>
                    {inv.salesOrder.orderNumber}
                  </Link>
                ) : null,
              },
              {
                label: "Credits invoice",
                value: inv.creditedInvoice ? (
                  <Link className="hover:text-brand" href={`/dashboard/sales/invoices/${inv.creditedInvoice.id}`}>
                    {inv.creditedInvoice.invoiceNumber}
                  </Link>
                ) : null,
              },
              { label: "Served by", value: inv.servedBy },
              { label: "Notes", value: inv.notes },
            ]}
          />
        </CardContent>
      </Card>

      {usesEfrisLayout(org) && inv.type !== "PROFORMA" && inv.status !== "VOID" && <FiscalDetailsCard inv={inv} />}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Lines</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 p-0 pb-6">
          <SalesLinesTable lines={inv.lines} />
          <div className="flex justify-end px-4">
            <TotalsSummary totals={totals} currency={inv.currency} />
          </div>
        </CardContent>
      </Card>

      {inv.type === "INVOICE" && inv.status !== "DRAFT" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Payments received</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <PaymentsTable
              payments={inv.payments}
              onDelete={(pid) => removePayment.mutateAsync(pid).then(() => toast.success("Payment removed"), (e) => toast.error(e.message))}
            />
            {open && outstanding > 0 && (
              <PaymentForm currency={inv.currency} outstanding={outstanding} onSubmit={(d) => pay.mutateAsync(d)} pending={pay.isPending} />
            )}
          </CardContent>
        </Card>
      )}

      {inv.type === "INVOICE" && inv.status !== "DRAFT" && inv.status !== "VOID" && (
        <MobileMoneyCard invoiceId={inv.id} outstanding={outstanding} currency={inv.currency} defaultPhone={inv.customer.phone} canRequest={!!open} />
      )}

      {inv.creditNotes.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Credit notes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            {inv.creditNotes.map((c) => (
              <Link key={c.id} href={`/dashboard/sales/invoices/${c.id}`} className="flex justify-between rounded-lg px-2 py-1.5 hover:bg-muted">
                <span className="text-ink">{c.invoiceNumber}</span>
                <span className="text-ink-muted">
                  {formatMoney(c.total, inv.currency)} · {c.status.toLowerCase()}
                </span>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
