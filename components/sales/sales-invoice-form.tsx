"use client"

import { useEffect, useRef } from "react"
import { useForm, useWatch, type Control, type UseFormSetValue } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"

import { salesInvoiceSchema, type SalesInvoiceInput } from "@/lib/validations/sales"
import { CURRENCIES, INCOTERMS_2020, PAYMENT_TERMS, dueDateFromTerms, toDateInput } from "@/lib/commerce"
import { apiFetch } from "@/lib/api-client"
import { Form } from "@/components/ui/form"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { FormSection, NumberField, SelectField, TextAreaField, TextField } from "@/components/forms/fields"
import { useCustomerPricing } from "@/hooks/use-price-lists"
import { EMPTY_LINE, LineItemsEditor, type WithLines } from "@/components/forms/line-items-editor"
import { useCompanyProfile } from "@/hooks/use-organization"
import { useCustomersOptions, useSalesInvoicesOptions, useSaveSalesInvoice, type SalesInvoiceDetail } from "@/hooks/use-sales"

const num = (v: string | null | undefined) => (v === null || v === undefined ? undefined : Number(v))

export function SalesInvoiceForm({ invoice }: { invoice?: SalesInvoiceDetail }) {
  const router = useRouter()
  const params = useSearchParams()
  const creditFor = params.get("creditFor")
  const { data: profile } = useCompanyProfile()
  const { data: customersData } = useCustomersOptions()
  const { data: invoicesData } = useSalesInvoicesOptions()
  const save = useSaveSalesInvoice(invoice?.id)

  const form = useForm<SalesInvoiceInput>({
    resolver: zodResolver(salesInvoiceSchema),
    defaultValues: invoice
      ? {
          type: invoice.type as SalesInvoiceInput["type"],
          customerId: invoice.customerId,
          salesOrderId: invoice.salesOrderId ?? "",
          creditedInvoiceId: invoice.creditedInvoiceId ?? "",
          issueDate: toDateInput(invoice.issueDate),
          supplyDate: toDateInput(invoice.supplyDate),
          dueDate: toDateInput(invoice.dueDate),
          currency: invoice.currency,
          exchangeRate: num(invoice.exchangeRate),
          paymentTerms: invoice.paymentTerms ?? "",
          incoterm: invoice.incoterm ?? "",
          incotermLocation: invoice.incotermLocation ?? "",
          customerReference: invoice.customerReference ?? "",
          shippingCost: num(invoice.shippingAmount) || undefined,
          notes: invoice.notes ?? "",
          servedBy: invoice.servedBy ?? "",
          lines: invoice.lines.map((l) => ({
            productId: l.productId ?? "",
            description: l.description,
            qty: Number(l.qty),
            unitPrice: Number(l.unitPrice),
            uom: l.uom ?? "EA",
            discountPercent: num(l.discountPercent),
            taxRatePercent: num(l.taxRatePercent),
            hsCode: l.hsCode ?? "",
            countryOfOrigin: l.countryOfOrigin ?? "",
          })),
        }
      : {
          type: creditFor ? "CREDIT_NOTE" : "INVOICE",
          customerId: params.get("customerId") ?? "",
          salesOrderId: "",
          creditedInvoiceId: creditFor ?? "",
          issueDate: toDateInput(new Date()),
          supplyDate: "",
          dueDate: "",
          currency: profile.currency ?? "USD",
          exchangeRate: undefined,
          paymentTerms: profile.defaultPaymentTerms ?? "",
          incoterm: "",
          incotermLocation: "",
          customerReference: "",
          shippingCost: undefined,
          notes: "",
          lines: [{ ...EMPTY_LINE }],
        },
  })
  const control = form.control
  const type = useWatch({ control, name: "type" })
  const customerId = useWatch({ control, name: "customerId" })
  const { priceFor } = useCustomerPricing(customerId || undefined)
  const creditedInvoiceId = useWatch({ control, name: "creditedInvoiceId" })
  const issueDate = useWatch({ control, name: "issueDate" })
  const paymentTerms = useWatch({ control, name: "paymentTerms" })
  const suggestedDue = issueDate ? dueDateFromTerms(new Date(issueDate), paymentTerms) : null

  const customerInvoices = (invoicesData?.salesInvoices ?? []).filter(
    (i) => i.customerId === customerId && i.type === "INVOICE" && ["ISSUED", "PARTIALLY_PAID", "PAID"].includes(i.status)
  )

  const previousCustomer = useRef(invoice?.customerId ?? "")
  useEffect(() => {
    if (!customerId || customerId === previousCustomer.current || invoice) return
    previousCustomer.current = customerId
    const c = customersData?.customers.find((x) => x.id === customerId)
    if (!c) return
    if (c.currency) form.setValue("currency", c.currency)
    if (c.paymentTerms) form.setValue("paymentTerms", c.paymentTerms)
    if (c.incoterm) form.setValue("incoterm", c.incoterm)
  }, [customerId, customersData, invoice, form])

  // Credit note: copy the original invoice's currency and lines to adjust.
  const previousCredited = useRef(invoice?.creditedInvoiceId ?? "")
  useEffect(() => {
    if (!creditedInvoiceId || creditedInvoiceId === previousCredited.current || invoice) return
    previousCredited.current = creditedInvoiceId
    apiFetch<SalesInvoiceDetail>(`/api/v1/sales-invoices/${creditedInvoiceId}`)
      .then((orig) => {
        form.setValue("currency", orig.currency)
        form.setValue(
          "lines",
          orig.lines.map((l) => ({
            productId: l.productId ?? "",
            description: l.description,
            qty: Number(l.qty),
            unitPrice: Number(l.unitPrice),
            uom: l.uom ?? "EA",
            discountPercent: num(l.discountPercent),
            taxRatePercent: num(l.taxRatePercent),
          }))
        )
        toast.info(`Lines copied from ${orig.invoiceNumber}. Reduce them to what is being credited.`)
      })
      .catch(() => {})
  }, [creditedInvoiceId, invoice, form])

  async function onSubmit(data: SalesInvoiceInput) {
    try {
      const saved = await save.mutateAsync(data)
      toast.success(invoice ? "Draft updated" : "Draft created. Review it, then issue it.")
      router.push(`/dashboard/sales/invoices/${invoice?.id ?? saved.id}`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong")
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Invoice details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <FormSection title="Document">
              {!invoice && (
                <SelectField
                  control={control}
                  name="type"
                  label="Type"
                  allowEmpty={false}
                  options={[
                    { value: "INVOICE", label: "Tax invoice" },
                    { value: "PROFORMA", label: "Proforma invoice" },
                    { value: "CREDIT_NOTE", label: "Credit note" },
                  ]}
                />
              )}
              <SelectField
                control={control}
                name="customerId"
                label="Customer"
                allowEmpty={false}
                emptyLabel="Select a customer"
                options={(customersData?.customers ?? []).map((c) => ({ value: c.id, label: `${c.name} (${c.country})` }))}
              />
              {type === "CREDIT_NOTE" && (
                <SelectField
                  control={control}
                  name="creditedInvoiceId"
                  label="Credits invoice"
                  emptyLabel="Select the invoice"
                  options={customerInvoices.map((i) => ({ value: i.id, label: i.invoiceNumber }))}
                />
              )}
              <TextField control={control} name="customerReference" label="Customer's reference / PO" />
              <TextField control={control} name="servedBy" label="Served by" placeholder="Defaults to you" />
            </FormSection>
            <FormSection title="Dates & terms">
              <TextField control={control} name="issueDate" label="Invoice date" type="date" />
              <TextField control={control} name="supplyDate" label="Date of supply (tax point)" type="date" />
              <SelectField control={control} name="paymentTerms" label="Payment terms" options={PAYMENT_TERMS.map((t) => ({ value: t.code, label: t.label }))} />
              <TextField
                control={control}
                name="dueDate"
                label="Due date"
                type="date"
                description={suggestedDue ? `From terms: ${toDateInput(suggestedDue)} (used if empty)` : undefined}
              />
            </FormSection>
            <FormSection title="Currency & delivery">
              <SelectField control={control} name="currency" label="Currency" allowEmpty={false} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
              <NumberField control={control} name="exchangeRate" label={`Exchange rate into ${profile.currency}`} step="any" description="Empty = stored rate for the invoice date." />
              <SelectField control={control} name="incoterm" label="Incoterm (2020)" options={INCOTERMS_2020.map((i) => ({ value: i.code, label: i.label }))} />
              <TextField control={control} name="incotermLocation" label="Named place" />
              <NumberField control={control} name="shippingCost" label="Freight / shipping charge" />
            </FormSection>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Lines</CardTitle>
          </CardHeader>
          <CardContent>
            <LineItemsEditor
              control={control as unknown as Control<WithLines>}
              setValue={form.setValue as unknown as UseFormSetValue<WithLines>}
              priceSource="sellingPrice"
              showTradeFields
              priceFor={priceFor}
            />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <TextAreaField control={control} name="notes" label="Notes / remarks (printed on the invoice)" rows={3} />
          </CardContent>
        </Card>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Saving..." : invoice ? "Save draft" : "Create draft"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
