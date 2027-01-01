"use client"

import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { customerSchema, type CustomerInput } from "@/lib/validations/sales"
import { CURRENCIES, INCOTERMS_2020, PAYMENT_TERMS } from "@/lib/commerce"
import { Form } from "@/components/ui/form"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { FormSection, NumberField, SelectField, TextAreaField, TextField } from "@/components/forms/fields"
import { useSaveCustomer, type Customer } from "@/hooks/use-sales"

export function CustomerForm({ customer }: { customer?: Customer }) {
  const router = useRouter()
  const save = useSaveCustomer(customer?.id)
  const form = useForm<CustomerInput>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      name: customer?.name ?? "",
      legalName: customer?.legalName ?? "",
      code: customer?.code ?? "",
      country: customer?.country ?? "",
      city: customer?.city ?? "",
      address: customer?.address ?? "",
      postalCode: customer?.postalCode ?? "",
      shippingAddress: customer?.shippingAddress ?? "",
      taxId: customer?.taxId ?? "",
      email: customer?.email ?? "",
      phone: customer?.phone ?? "",
      website: customer?.website ?? "",
      contactName: customer?.contactName ?? "",
      currency: customer?.currency ?? "",
      paymentTerms: customer?.paymentTerms ?? "",
      incoterm: customer?.incoterm ?? "",
      creditLimit: customer?.creditLimit ? Number(customer.creditLimit) : undefined,
      status: (customer?.status as CustomerInput["status"]) ?? "ACTIVE",
      notes: customer?.notes ?? "",
    },
  })
  const control = form.control

  async function onSubmit(data: CustomerInput) {
    try {
      const saved = await save.mutateAsync(data)
      toast.success(customer ? "Customer updated" : "Customer created")
      router.push(`/dashboard/sales/customers/${customer?.id ?? saved.id}`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong")
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardContent className="space-y-6 pt-6">
            <FormSection title="Identity">
              <TextField control={control} name="name" label="Trading name" />
              <TextField control={control} name="legalName" label="Registered legal name" />
              <TextField control={control} name="code" label="Customer code" />
              <TextField control={control} name="taxId" label="Tax / VAT ID" />
              <SelectField
                control={control}
                name="status"
                label="Status"
                allowEmpty={false}
                options={[
                  { value: "ACTIVE", label: "Active" },
                  { value: "ON_HOLD", label: "On hold (no new orders)" },
                  { value: "INACTIVE", label: "Inactive" },
                ]}
              />
            </FormSection>
            <FormSection title="Address" description="Used on invoices and to place the customer on the supply chain map.">
              <TextField control={control} name="address" label="Street address" className="sm:col-span-2" />
              <TextField control={control} name="city" label="City" />
              <TextField control={control} name="postalCode" label="Postal code" />
              <TextField control={control} name="country" label="Country" />
              <TextAreaField control={control} name="shippingAddress" label="Delivery address (if different)" rows={2} className="sm:col-span-2 lg:col-span-3" />
            </FormSection>
            <FormSection title="Contact">
              <TextField control={control} name="contactName" label="Contact person" />
              <TextField control={control} name="email" label="Email" type="email" />
              <TextField control={control} name="phone" label="Phone" />
              <TextField control={control} name="website" label="Website" />
            </FormSection>
            <FormSection title="Commercial terms">
              <SelectField control={control} name="currency" label="Invoice currency" options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
              <SelectField control={control} name="paymentTerms" label="Payment terms" options={PAYMENT_TERMS.map((t) => ({ value: t.code, label: t.label }))} />
              <SelectField control={control} name="incoterm" label="Usual Incoterm" options={INCOTERMS_2020.map((i) => ({ value: i.code, label: i.label }))} />
              <NumberField control={control} name="creditLimit" label="Credit limit (base currency)" description="Confirming an order above this needs an override." />
            </FormSection>
            <TextAreaField control={control} name="notes" label="Notes" rows={3} />
          </CardContent>
        </Card>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Saving..." : customer ? "Save changes" : "Create customer"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
