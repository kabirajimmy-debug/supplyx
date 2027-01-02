"use client"

import { useEffect, useRef } from "react"
import { useForm, useWatch, type Control, type UseFormSetValue } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"

import { salesOrderSchema, type SalesOrderInput } from "@/lib/validations/sales"
import { CURRENCIES, INCOTERMS_2020, PAYMENT_TERMS, toDateInput } from "@/lib/commerce"
import { Form } from "@/components/ui/form"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { FormSection, NumberField, SelectField, TextAreaField, TextField } from "@/components/forms/fields"
import { useCustomerPricing } from "@/hooks/use-price-lists"
import { EMPTY_LINE, LineItemsEditor, type WithLines } from "@/components/forms/line-items-editor"
import { useCompanyProfile } from "@/hooks/use-organization"
import { useWarehousesOptions } from "@/hooks/use-warehouses"
import { useCustomersOptions, useSaveSalesOrder, type SalesOrderDetail } from "@/hooks/use-sales"

const num = (v: string | null | undefined) => (v === null || v === undefined ? undefined : Number(v))

export function SalesOrderForm({ order }: { order?: SalesOrderDetail }) {
  const router = useRouter()
  const params = useSearchParams()
  const { data: profile } = useCompanyProfile()
  const { data: customersData } = useCustomersOptions()
  const { data: warehousesData } = useWarehousesOptions()
  const save = useSaveSalesOrder(order?.id)

  const form = useForm<SalesOrderInput>({
    resolver: zodResolver(salesOrderSchema),
    defaultValues: order
      ? {
          customerId: order.customerId,
          customerReference: order.customerReference ?? "",
          orderDate: toDateInput(order.orderDate),
          requestedDeliveryDate: toDateInput(order.requestedDeliveryDate),
          currency: order.currency,
          exchangeRate: num(order.exchangeRate),
          incoterm: order.incoterm ?? "",
          incotermLocation: order.incotermLocation ?? "",
          paymentTerms: order.paymentTerms ?? "",
          shipFromWarehouseId: order.shipFromWarehouseId ?? "",
          shippingAddress: order.shippingAddress ?? "",
          shippingCost: num(order.shippingCost),
          notes: order.notes ?? "",
          lines: order.lines.map((l) => ({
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
          customerId: params.get("customerId") ?? "",
          customerReference: "",
          orderDate: toDateInput(new Date()),
          requestedDeliveryDate: "",
          currency: profile.currency ?? "USD",
          exchangeRate: undefined,
          incoterm: "",
          incotermLocation: "",
          paymentTerms: profile.defaultPaymentTerms ?? "",
          shipFromWarehouseId: "",
          shippingAddress: "",
          shippingCost: undefined,
          notes: "",
          lines: [{ ...EMPTY_LINE }],
        },
  })
  const control = form.control
  const customerId = useWatch({ control, name: "customerId" })
  const currencyValue = useWatch({ control, name: "currency" })
  const { priceList, priceFor } = useCustomerPricing(customerId || undefined)
  const currency = useWatch({ control, name: "currency" })

  // New order: copy the customer's currency, terms, Incoterm and delivery address.
  const previous = useRef(order?.customerId ?? "")
  useEffect(() => {
    if (!customerId || customerId === previous.current || order) return
    previous.current = customerId
    const c = customersData?.customers.find((x) => x.id === customerId)
    if (!c) return
    if (c.currency) form.setValue("currency", c.currency)
    if (c.paymentTerms) form.setValue("paymentTerms", c.paymentTerms)
    if (c.incoterm) form.setValue("incoterm", c.incoterm)
    if (c.shippingAddress || c.address) form.setValue("shippingAddress", c.shippingAddress ?? [c.address, c.city, c.country].filter(Boolean).join(", "))
  }, [customerId, customersData, order, form])

  async function onSubmit(data: SalesOrderInput) {
    try {
      const saved = await save.mutateAsync(data)
      toast.success(order ? "Order updated" : "Order created")
      router.push(`/dashboard/sales/orders/${order?.id ?? saved.id}`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong")
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Order details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <FormSection title="Customer">
              <SelectField
                control={control}
                name="customerId"
                label="Customer"
                allowEmpty={false}
                emptyLabel="Select a customer"
                options={(customersData?.customers ?? []).filter((c) => c.status !== "INACTIVE").map((c) => ({ value: c.id, label: `${c.name} (${c.country})` }))}
              />
              <TextField control={control} name="customerReference" label="Customer's PO number" />
              <TextField control={control} name="orderDate" label="Order date" type="date" />
              <TextField control={control} name="requestedDeliveryDate" label="Delivery by" type="date" />
            </FormSection>
            <FormSection title="Terms">
              <SelectField control={control} name="currency" label="Currency" allowEmpty={false} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
              <NumberField
                control={control}
                name="exchangeRate"
                label={`Exchange rate (1 ${currency} in ${profile.currency})`}
                step="any"
                description="Empty = stored rate for the order date."
              />
              <SelectField control={control} name="paymentTerms" label="Payment terms" options={PAYMENT_TERMS.map((t) => ({ value: t.code, label: t.label }))} />
              <SelectField control={control} name="incoterm" label="Incoterm (2020)" options={INCOTERMS_2020.map((i) => ({ value: i.code, label: i.label }))} />
              <TextField control={control} name="incotermLocation" label="Named place" />
              <NumberField control={control} name="shippingCost" label="Freight / shipping charge" />
            </FormSection>
            <FormSection title="Shipping">
              <SelectField
                control={control}
                name="shipFromWarehouseId"
                label="Ship from"
                emptyLabel="Not decided"
                options={(warehousesData?.warehouses ?? []).map((w) => ({ value: w.id, label: w.name }))}
              />
              <TextAreaField control={control} name="shippingAddress" label="Deliver to" rows={2} className="sm:col-span-2" />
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
            {priceList && (
              <p className="mt-2 text-xs text-ink-muted">
                Prices from {priceList.name} ({priceList.currency}) are used for this customer{currencyValue !== priceList.currency ? ` when the order is in ${priceList.currency}` : ""}.
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <TextAreaField control={control} name="notes" label="Notes (printed on the confirmation)" rows={3} />
          </CardContent>
        </Card>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Saving..." : order ? "Save changes" : "Create order"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
