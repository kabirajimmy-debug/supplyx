"use client"

import { useEffect, useRef } from "react"
import { useForm, useWatch, type Control, type UseFormSetValue } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { purchaseOrderSchema, type PurchaseOrderInput } from "@/lib/validations/purchase-order"
import { CURRENCIES, INCOTERMS_2020, PAYMENT_TERMS, toDateInput } from "@/lib/commerce"
import { apiFetch } from "@/lib/api-client"
import { Form } from "@/components/ui/form"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { FormSection, NumberField, SelectField, SwitchField, TextAreaField, TextField } from "@/components/forms/fields"
import { EMPTY_LINE, LineItemsEditor, type WithLines } from "@/components/forms/line-items-editor"
import { useSuppliersOptions } from "@/hooks/use-suppliers"
import { useWarehousesOptions } from "@/hooks/use-warehouses"
import { useContractsOptions } from "@/hooks/use-contracts"
import { useCompanyProfile } from "@/hooks/use-organization"
import { useExchangeRates } from "@/hooks/use-commerce"
import { useCreatePurchaseOrder, useUpdatePurchaseOrder, type PurchaseOrderDetail } from "@/hooks/use-purchase-orders"

function num(v: string | null | undefined) {
  return v === null || v === undefined ? undefined : Number(v)
}

function defaultsFrom(po: PurchaseOrderDetail | undefined, fallbackCurrency: string, fallbackTerms: string | null): PurchaseOrderInput {
  if (!po) {
    return {
      supplierId: "",
      quotationId: "",
      incoterms: "",
      currency: fallbackCurrency,
      isBlanket: false,
      orderDate: toDateInput(new Date()),
      requestedDeliveryDate: "",
      deliveryWarehouseId: "",
      deliveryAddress: "",
      incotermLocation: "",
      paymentTerms: fallbackTerms ?? "",
      buyerContactName: "",
      buyerContactEmail: "",
      supplierReference: "",
      contractId: "",
      shippingCost: undefined,
      exchangeRate: undefined,
      notes: "",
      termsAndConditions: "",
      lines: [{ ...EMPTY_LINE }],
    }
  }
  return {
    supplierId: po.supplierId,
    quotationId: po.quotationId ?? "",
    incoterms: po.incoterms ?? "",
    currency: po.currency,
    isBlanket: po.isBlanket,
    orderDate: toDateInput(po.orderDate ?? po.createdAt),
    requestedDeliveryDate: toDateInput(po.requestedDeliveryDate),
    deliveryWarehouseId: po.deliveryWarehouseId ?? "",
    deliveryAddress: po.deliveryAddress ?? "",
    incotermLocation: po.incotermLocation ?? "",
    paymentTerms: po.paymentTerms ?? "",
    buyerContactName: po.buyerContactName ?? "",
    buyerContactEmail: po.buyerContactEmail ?? "",
    supplierReference: po.supplierReference ?? "",
    contractId: po.contractId ?? "",
    shippingCost: num(po.shippingCost),
    exchangeRate: num(po.exchangeRate),
    notes: po.notes ?? "",
    termsAndConditions: po.termsAndConditions ?? "",
    lines: po.lines.map((l) => ({
      productId: l.productId ?? "",
      description: l.description,
      qty: Number(l.qty),
      unitPrice: Number(l.unitPrice),
      uom: l.uom ?? "EA",
      discountPercent: num(l.discountPercent),
      taxRatePercent: num(l.taxRatePercent),
      requestedDate: toDateInput(l.requestedDate),
    })),
  }
}

/** Create or amend a purchase order with full international terms. */
export function PoForm({ po }: { po?: PurchaseOrderDetail }) {
  const router = useRouter()
  const { data: profile } = useCompanyProfile()
  const { data: suppliersData } = useSuppliersOptions()
  const { data: warehousesData } = useWarehousesOptions()
  const { data: contractsData } = useContractsOptions()
  const { data: fx } = useExchangeRates()
  const createMutation = useCreatePurchaseOrder()
  const updateMutation = useUpdatePurchaseOrder(po?.id ?? "")
  const isEdit = !!po

  const form = useForm<PurchaseOrderInput>({
    resolver: zodResolver(purchaseOrderSchema),
    defaultValues: defaultsFrom(po, profile.currency ?? "USD", profile.defaultPaymentTerms),
  })
  const control = form.control
  const supplierId = useWatch({ control, name: "supplierId" })
  const currency = useWatch({ control, name: "currency" })
  const storedRate = fx?.rates.find((r) => r.currency === currency)

  const supplierContracts = (contractsData?.contracts ?? []).filter((c) => c.supplierId === supplierId && c.status !== "TERMINATED")

  async function onSupplierChange(id: string) {
    form.setValue("contractId", "")
    if (isEdit) return
    // Pre-fill the supplier's agreed commercial terms on a new PO.
    try {
      const s = await apiFetch<{ currency: string | null; incoterms: string | null; paymentTerms?: string | null }>(`/api/v1/suppliers/${id}`)
      if (s.currency) form.setValue("currency", s.currency)
      if (s.incoterms) form.setValue("incoterms", s.incoterms)
      if (s.paymentTerms) form.setValue("paymentTerms", s.paymentTerms)
    } catch {
      // Pre-filling is a convenience only.
    }
  }

  // When the supplier changes, clear the contract and (on a new PO) pre-fill
  // the supplier's agreed commercial terms.
  const previousSupplier = useRef(po?.supplierId ?? "")
  useEffect(() => {
    if (!supplierId || supplierId === previousSupplier.current) return
    previousSupplier.current = supplierId
    void onSupplierChange(supplierId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supplierId])

  async function onSubmit(data: PurchaseOrderInput) {
    try {
      if (isEdit) {
        await updateMutation.mutateAsync(data)
        toast.success(po.status === "DRAFT" ? "Purchase order saved" : `Amended: revision ${po.revision + 1}`)
        router.push(`/dashboard/procurement/purchase-orders/${po.id}`)
      } else {
        const created = await createMutation.mutateAsync(data)
        toast.success("Purchase order created")
        router.push(`/dashboard/procurement/purchase-orders/${(created as { id: string }).id}`)
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong — please try again")
    }
  }

  const pending = createMutation.isPending || updateMutation.isPending

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Order details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <FormSection title="Supplier">
              <div className="sm:col-span-2 lg:col-span-1">
                <SelectField
                  control={control}
                  name="supplierId"
                  label="Supplier"
                  allowEmpty={false}
                  emptyLabel="Select a supplier"
                  options={(suppliersData?.suppliers ?? []).map((s) => ({ value: s.id, label: `${s.name} (${s.country})` }))}
                />
              </div>
              <SelectField
                control={control}
                name="contractId"
                label="Under contract"
                emptyLabel="No contract"
                description="Prices are checked against the contract's price list."
                options={supplierContracts.map((c) => ({ value: c.id, label: c.contractNumber ? `${c.contractNumber} · ${c.title}` : c.title }))}
              />
              <TextField control={control} name="supplierReference" label="Supplier quote / reference" />
              <SwitchField control={control} name="isBlanket" label="Blanket order" description="Call-offs against one order over time" />
            </FormSection>

            <FormSection title="Dates & delivery">
              <TextField control={control} name="orderDate" label="Order date" type="date" />
              <TextField control={control} name="requestedDeliveryDate" label="Requested delivery date" type="date" />
              <SelectField
                control={control}
                name="deliveryWarehouseId"
                label="Deliver to warehouse"
                emptyLabel="Other address"
                options={(warehousesData?.warehouses ?? []).map((w) => ({ value: w.id, label: w.name }))}
              />
              <TextAreaField
                control={control}
                name="deliveryAddress"
                label="Delivery address / instructions"
                rows={2}
                className="sm:col-span-2 lg:col-span-3"
                placeholder="Full address if not a warehouse; dock hours, contact on site..."
              />
            </FormSection>

            <FormSection title="Commercial terms">
              <SelectField control={control} name="currency" label="Currency" allowEmpty={false} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
              <SelectField
                control={control}
                name="incoterms"
                label="Incoterm (2020)"
                options={INCOTERMS_2020.map((i) => ({ value: i.code, label: i.label }))}
              />
              <TextField control={control} name="incotermLocation" label="Named place" placeholder="e.g. Shanghai port" />
              <SelectField
                control={control}
                name="paymentTerms"
                label="Payment terms"
                options={PAYMENT_TERMS.map((t) => ({ value: t.code, label: t.label }))}
              />
              <NumberField
                control={control}
                name="exchangeRate"
                label={`Exchange rate (1 ${currency} in ${profile.currency})`}
                step="any"
                placeholder={currency === profile.currency ? "1" : storedRate ? storedRate.rate.toPrecision(6) : "No stored rate"}
                description={currency === profile.currency ? "Same as base currency." : "Leave empty to use the stored rate for the order date."}
              />
              <NumberField control={control} name="shippingCost" label="Freight / shipping charge" />
            </FormSection>

            <FormSection title="Buyer contact">
              <TextField control={control} name="buyerContactName" label="Name" />
              <TextField control={control} name="buyerContactEmail" label="Email" type="email" />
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
              showRequestedDate
            />
            {form.formState.errors.lines?.message && <p className="mt-2 text-sm text-destructive">{form.formState.errors.lines.message}</p>}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="grid gap-4 pt-6 sm:grid-cols-2">
            <TextAreaField control={control} name="notes" label="Notes to supplier" rows={4} />
            <TextAreaField
              control={control}
              name="termsAndConditions"
              label="Terms & conditions"
              rows={4}
              placeholder="Printed on the purchase order. Leave empty if a contract or your standard terms apply."
            />
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Saving..." : isEdit ? (po.status === "DRAFT" ? "Save changes" : "Save amendment") : "Create purchase order"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
