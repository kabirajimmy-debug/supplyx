"use client"

import { useEffect, useRef, useState } from "react"
import { useForm, useWatch, type Control, type UseFormSetValue } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Paperclip } from "lucide-react"

import { supplierInvoiceSchema, type SupplierInvoiceInput } from "@/lib/validations/finance"
import { CURRENCIES, PAYMENT_TERMS, documentTotals, dueDateFromTerms, toDateInput } from "@/lib/commerce"
import { apiFetch } from "@/lib/api-client"
import { Form } from "@/components/ui/form"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { FormSection, NumberField, SelectField, TextAreaField, TextField } from "@/components/forms/fields"
import { EMPTY_LINE, LineItemsEditor, type WithLines } from "@/components/forms/line-items-editor"
import { useSuppliersOptions } from "@/hooks/use-suppliers"
import { usePurchaseOrdersOptions, type PurchaseOrderDetail } from "@/hooks/use-purchase-orders"
import { useCompanyProfile } from "@/hooks/use-organization"
import { useTaxRates } from "@/hooks/use-commerce"
import { useFileUpload } from "@/hooks/use-file-upload"
import {
  useCreateSupplierInvoice,
  useSupplierInvoicesOptions,
  useUpdateSupplierInvoice,
  type SupplierInvoiceDetail,
} from "@/hooks/use-finance"

const num = (v: string | null | undefined) => (v === null || v === undefined ? undefined : Number(v))

function defaultsFrom(inv: SupplierInvoiceDetail | undefined, currency: string, buyerTaxId: string | null): SupplierInvoiceInput {
  if (!inv) {
    return {
      supplierId: "",
      poId: "",
      invoiceNumber: "",
      amount: 0,
      currency,
      dueDate: "",
      type: "INVOICE",
      creditedInvoiceId: "",
      invoiceDate: toDateInput(new Date()),
      receivedDate: toDateInput(new Date()),
      supplyDate: "",
      paymentTerms: "",
      supplierTaxId: "",
      buyerTaxId: buyerTaxId ?? "",
      shippingCost: undefined,
      withholdingTaxPercent: undefined,
      exchangeRate: undefined,
      fileUrl: "",
      fileName: "",
      notes: "",
      fiscalDocumentNumber: "",
      fiscalVerificationCode: "",
      fiscalDeviceNumber: "",
      lines: [{ ...EMPTY_LINE }],
    }
  }
  return {
    supplierId: inv.supplierId,
    poId: inv.poId ?? "",
    invoiceNumber: inv.invoiceNumber,
    amount: Number(inv.amount),
    currency: inv.currency,
    dueDate: toDateInput(inv.dueDate),
    type: inv.type === "CREDIT_NOTE" ? "CREDIT_NOTE" : "INVOICE",
    creditedInvoiceId: inv.creditedInvoiceId ?? "",
    invoiceDate: toDateInput(inv.invoiceDate),
    receivedDate: toDateInput(inv.receivedDate),
    supplyDate: toDateInput(inv.supplyDate),
    paymentTerms: inv.paymentTerms ?? "",
    supplierTaxId: inv.supplierTaxId ?? "",
    buyerTaxId: inv.buyerTaxId ?? "",
    shippingCost: num(inv.shippingAmount),
    withholdingTaxPercent: num(inv.withholdingTaxPercent),
    exchangeRate: num(inv.exchangeRate),
    fileUrl: inv.fileUrl ?? "",
    fileName: inv.fileName ?? "",
    notes: inv.notes ?? "",
    fiscalDocumentNumber: inv.fiscalDocumentNumber ?? "",
    fiscalVerificationCode: inv.fiscalVerificationCode ?? "",
    fiscalDeviceNumber: inv.fiscalDeviceNumber ?? "",
    lines: inv.lines.map((l) => ({
      poLineId: l.poLineId ?? "",
      productId: l.poLine?.productId ?? "",
      description: l.description ?? l.poLine?.description ?? "",
      qty: Number(l.qty),
      unitPrice: Number(l.unitPrice),
      uom: l.uom ?? "EA",
      discountPercent: num(l.discountPercent),
      taxRatePercent: num(l.taxRatePercent),
    })),
  }
}

/** Record or correct a supplier invoice or credit note with full tax detail. */
export function SupplierInvoiceForm({ invoice }: { invoice?: SupplierInvoiceDetail }) {
  const router = useRouter()
  const { data: profile } = useCompanyProfile()
  const { data: suppliersData } = useSuppliersOptions()
  const { data: posData } = usePurchaseOrdersOptions()
  const { data: invoicesData } = useSupplierInvoicesOptions()
  const { data: taxData } = useTaxRates()
  const createMutation = useCreateSupplierInvoice()
  const updateMutation = useUpdateSupplierInvoice(invoice?.id ?? "")
  const { upload, isUploading } = useFileUpload()
  const [uploadKey] = useState(() => crypto.randomUUID())
  const isEdit = !!invoice

  const form = useForm<SupplierInvoiceInput>({
    resolver: zodResolver(supplierInvoiceSchema),
    defaultValues: defaultsFrom(invoice, profile.currency ?? "USD", profile.taxId),
  })
  const control = form.control
  const supplierId = useWatch({ control, name: "supplierId" })
  const poId = useWatch({ control, name: "poId" })
  const type = useWatch({ control, name: "type" })
  const invoiceDate = useWatch({ control, name: "invoiceDate" })
  const paymentTerms = useWatch({ control, name: "paymentTerms" })
  const withholding = useWatch({ control, name: "withholdingTaxPercent" })
  const fileName = useWatch({ control, name: "fileName" })

  const supplierPos = (posData?.purchaseOrders ?? []).filter(
    (p) => (!supplierId || p.supplierId === supplierId) && !["DRAFT", "CANCELLED"].includes(p.status)
  )
  const supplierInvoices = (invoicesData?.invoices ?? []).filter(
    (i) => i.supplierId === supplierId && i.type === "INVOICE" && i.status !== "CANCELLED" && i.id !== invoice?.id
  )
  const withholdingRates = (taxData?.taxRates ?? []).filter((t) => t.type === "WITHHOLDING" && t.active)

  // Supplier change: pre-fill their tax ID, payment terms and currency (new invoices only).
  const previousSupplier = useRef(invoice?.supplierId ?? "")
  useEffect(() => {
    if (!supplierId || supplierId === previousSupplier.current) return
    previousSupplier.current = supplierId
    if (isEdit) return
    apiFetch<{ taxId: string | null; currency: string | null; paymentTerms?: string | null }>(`/api/v1/suppliers/${supplierId}`)
      .then((s) => {
        if (s.taxId) form.setValue("supplierTaxId", s.taxId)
        if (s.currency) form.setValue("currency", s.currency)
        if (s.paymentTerms) form.setValue("paymentTerms", s.paymentTerms)
      })
      .catch(() => {})
  }, [supplierId, isEdit, form])

  // PO change: copy its currency, terms and lines (what was received, else what was ordered).
  const previousPo = useRef(invoice?.poId ?? "")
  useEffect(() => {
    if (!poId || poId === previousPo.current) return
    previousPo.current = poId
    if (isEdit) return
    apiFetch<PurchaseOrderDetail>(`/api/v1/purchase-orders/${poId}`)
      .then((po) => {
        form.setValue("supplierId", po.supplierId)
        form.setValue("currency", po.currency)
        if (po.paymentTerms) form.setValue("paymentTerms", po.paymentTerms)
        if (po.shippingCost) form.setValue("shippingCost", Number(po.shippingCost))
        form.setValue(
          "lines",
          po.lines.map((l) => ({
            poLineId: l.id,
            productId: l.productId ?? "",
            description: l.description,
            qty: Number(l.receivedQty) > 0 ? Number(l.receivedQty) : Number(l.qty),
            unitPrice: Number(l.unitPrice),
            uom: l.uom ?? "EA",
            discountPercent: num(l.discountPercent),
            taxRatePercent: num(l.taxRatePercent),
          }))
        )
        toast.info(`Lines copied from ${po.poNumber}. Adjust them to match the supplier's invoice.`)
      })
      .catch(() => toast.error("Couldn't load the purchase order"))
  }, [poId, isEdit, form])

  const suggestedDue = invoiceDate ? dueDateFromTerms(new Date(invoiceDate), paymentTerms) : null

  async function attach(file: File) {
    try {
      const { fileUrl, fileName: name } = await upload(file, "supplier-invoice", invoice?.id ?? uploadKey)
      form.setValue("fileUrl", fileUrl)
      form.setValue("fileName", name)
      toast.success("File attached")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed")
    }
  }

  async function onSubmit(data: SupplierInvoiceInput) {
    const lines = data.lines.filter((l) => l.description?.trim() || l.unitPrice > 0)
    const payload = { ...data, lines, amount: documentTotals(lines, { shipping: data.shippingCost }).total }
    try {
      if (isEdit) {
        await updateMutation.mutateAsync(payload)
        toast.success("Invoice updated")
        router.push(`/dashboard/finance/invoices/${invoice.id}`)
      } else {
        const created = await createMutation.mutateAsync(payload)
        toast.success(data.type === "CREDIT_NOTE" ? "Credit note recorded" : "Invoice recorded")
        router.push(`/dashboard/finance/invoices/${created.id}`)
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong")
    }
  }

  const pending = createMutation.isPending || updateMutation.isPending

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Invoice details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <FormSection title="Document">
              <SelectField
                control={control}
                name="type"
                label="Type"
                allowEmpty={false}
                options={[
                  { value: "INVOICE", label: "Invoice" },
                  { value: "CREDIT_NOTE", label: "Credit note" },
                ]}
              />
              <TextField control={control} name="invoiceNumber" label={type === "CREDIT_NOTE" ? "Credit note number" : "Supplier's invoice number"} />
              <SelectField
                control={control}
                name="supplierId"
                label="Supplier"
                allowEmpty={false}
                emptyLabel="Select a supplier"
                options={(suppliersData?.suppliers ?? []).map((s) => ({ value: s.id, label: `${s.name} (${s.country})` }))}
              />
              <SelectField
                control={control}
                name="poId"
                label="Purchase order"
                emptyLabel="No purchase order"
                description="Choosing one copies its lines and checks the match."
                options={supplierPos.map((p) => ({ value: p.id, label: `${p.poNumber} · ${p.supplier.name}` }))}
              />
              {type === "CREDIT_NOTE" && (
                <SelectField
                  control={control}
                  name="creditedInvoiceId"
                  label="Credits invoice"
                  emptyLabel="Select the original invoice"
                  options={supplierInvoices.map((i) => ({ value: i.id, label: i.invoiceNumber }))}
                />
              )}
            </FormSection>

            <FormSection title="Dates & terms">
              <TextField control={control} name="invoiceDate" label="Invoice date" type="date" />
              <TextField control={control} name="supplyDate" label="Date of supply (tax point)" type="date" />
              <TextField control={control} name="receivedDate" label="Received on" type="date" />
              <SelectField control={control} name="paymentTerms" label="Payment terms" options={PAYMENT_TERMS.map((t) => ({ value: t.code, label: t.label }))} />
              <TextField
                control={control}
                name="dueDate"
                label="Due date"
                type="date"
                description={suggestedDue ? `From terms: ${toDateInput(suggestedDue)} (used if left empty)` : undefined}
              />
            </FormSection>

            <FormSection title="Currency & tax">
              <SelectField control={control} name="currency" label="Currency" allowEmpty={false} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
              <NumberField control={control} name="exchangeRate" label={`Exchange rate into ${profile.currency}`} step="any" description="Empty = stored rate for the invoice date." />
              <TextField control={control} name="supplierTaxId" label="Supplier tax / VAT ID" />
              <TextField control={control} name="buyerTaxId" label="Your tax / VAT ID" />
              <TextField control={control} name="fiscalDocumentNumber" label="Fiscal Document Number (FDN)" description="From a fiscal e-invoice, e.g. URA EFRIS." />
              <TextField control={control} name="fiscalVerificationCode" label="Verification code" />
              <TextField control={control} name="fiscalDeviceNumber" label="Fiscal device number" />
              <NumberField
                control={control}
                name="withholdingTaxPercent"
                label="Withholding tax %"
                description={
                  withholdingRates.length
                    ? `Your rates: ${withholdingRates.map((r) => `${r.name}`).join(", ")}`
                    : "Deducted from the amount you pay, if applicable."
                }
              />
              <NumberField control={control} name="shippingCost" label="Freight / shipping on invoice" />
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
              priceSource="cost"
              withholdingPercent={withholding ?? 0}
            />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="grid gap-4 pt-6 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="invoice-file">Supplier&apos;s invoice (PDF or image)</Label>
              <Input
                id="invoice-file"
                type="file"
                accept="application/pdf,image/*"
                disabled={isUploading}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) void attach(file)
                }}
              />
              {fileName && (
                <p className="flex items-center gap-1 text-xs text-ink-muted">
                  <Paperclip className="size-3" /> {fileName}
                </p>
              )}
            </div>
            <TextAreaField control={control} name="notes" label="Notes" rows={3} />
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending || isUploading}>
            {pending ? "Saving..." : isEdit ? "Save changes" : type === "CREDIT_NOTE" ? "Record credit note" : "Record invoice"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
