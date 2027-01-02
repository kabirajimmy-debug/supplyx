"use client"

import { LogoField } from "@/components/dashboard/logo-field"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"

import { companyProfileSchema, type CompanyProfileInput } from "@/lib/validations/organization"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useCompanyProfile, useUpdateCompanyProfile } from "@/hooks/use-organization"
import { DOCUMENT_LOCALES } from "@/lib/validations/organization"
import { CURRENCIES, PAYMENT_TERMS } from "@/lib/commerce"
import { FormSection, SelectField, SwitchField, TextAreaField, TextField } from "@/components/forms/fields"

export function CompanyProfileForm() {
  const { data: profile } = useCompanyProfile()
  const updateMutation = useUpdateCompanyProfile()

  const form = useForm<CompanyProfileInput>({
    resolver: zodResolver(companyProfileSchema),
    mode: "onTouched",
    defaultValues: {
      name: profile.name,
      address: profile.address ?? "",
      country: profile.country ?? "",
      phone: profile.phone ?? "",
      email: profile.email ?? "",
      taxId: profile.taxId ?? "",
      legalName: profile.legalName ?? "",
      city: profile.city ?? "",
      postalCode: profile.postalCode ?? "",
      website: profile.website ?? "",
      currency: profile.currency ?? "USD",
      documentLocale: profile.documentLocale ?? "",
      defaultPaymentTerms: profile.defaultPaymentTerms ?? "",
      bankName: profile.bankName ?? "",
      bankAccountName: profile.bankAccountName ?? "",
      bankAccountNumber: profile.bankAccountNumber ?? "",
      bankIban: profile.bankIban ?? "",
      bankSwiftCode: profile.bankSwiftCode ?? "",
      bankCountry: profile.bankCountry ?? "",
      documentFooter: profile.documentFooter ?? "",
      businessRegNumber: profile.businessRegNumber ?? "",
      tradeName: profile.tradeName ?? "",
      invoiceFormat: (profile.invoiceFormat ?? "") as CompanyProfileInput["invoiceFormat"],
      documentLogo: profile.documentLogo ?? "",
      allowSelfApproval: profile.allowSelfApproval ?? false,
    },
  })

  const logo = useWatch({ control: form.control, name: "documentLogo" })

  async function onSubmit(data: CompanyProfileInput) {
    try {
      await updateMutation.mutateAsync(data)
      toast.success("Company profile updated")
    } catch {
      toast.error("Something went wrong — please try again")
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Company profile</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-ink-faint">
              Used as the consignee/importer block on generated trade documents (commercial invoices, customs
              declarations) and elsewhere the organization&apos;s legal identity is referenced.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Legal name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="country"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Country</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Registered address</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input type="email" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="taxId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tax / VAT ID</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">International documents &amp; banking</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <p className="text-xs text-ink-faint">
              Printed on purchase orders, sales invoices and contracts you send to partners abroad. The base currency is what
              reports convert foreign-currency documents into.
            </p>
            <LogoField
              value={logo ?? ""}
              onChange={(v) => form.setValue("documentLogo", v, { shouldDirty: true })}
            />
            <FormSection title="Legal identity">
              <TextField control={form.control} name="legalName" label="Registered legal name" placeholder="e.g. Acme Trading Ltd" />
              <TextField control={form.control} name="tradeName" label="Trade name" placeholder="If different from the legal name" />
              <TextField control={form.control} name="businessRegNumber" label="Business registration number (BRN)" />
              <TextField control={form.control} name="city" label="City" />
              <TextField control={form.control} name="postalCode" label="Postal code" />
              <TextField control={form.control} name="website" label="Website" type="url" />
            </FormSection>
            <FormSection title="Defaults">
              <SelectField
                control={form.control}
                name="currency"
                label="Base currency"
                allowEmpty={false}
                options={CURRENCIES.map((c) => ({ value: c, label: c }))}
              />
              <SelectField
                control={form.control}
                name="defaultPaymentTerms"
                label="Default payment terms"
                options={PAYMENT_TERMS.map((t) => ({ value: t.code, label: t.label }))}
              />
              <SelectField
                control={form.control}
                name="documentLocale"
                label="Date & number format on documents"
                emptyLabel="English (UK)"
                options={DOCUMENT_LOCALES.map((l) => ({ value: l.value, label: l.label }))}
              />
              <SelectField
                control={form.control}
                name="invoiceFormat"
                label="Tax invoice layout"
                emptyLabel="Automatic (URA EFRIS in Uganda)"
                options={[
                  { value: "URA_EFRIS", label: "URA EFRIS e-invoice (Uganda)" },
                  { value: "STANDARD", label: "Standard international invoice" },
                ]}
              />
            </FormSection>
            <FormSection title="Bank details for receiving payment" description="Printed on your sales invoices.">
              <TextField control={form.control} name="bankName" label="Bank name" />
              <TextField control={form.control} name="bankAccountName" label="Account name" />
              <TextField control={form.control} name="bankAccountNumber" label="Account number" />
              <TextField control={form.control} name="bankIban" label="IBAN" />
              <TextField control={form.control} name="bankSwiftCode" label="SWIFT / BIC" />
              <TextField control={form.control} name="bankCountry" label="Bank country" />
            </FormSection>
            <TextAreaField
              control={form.control}
              name="documentFooter"
              label="Document footer"
              rows={2}
              placeholder="e.g. Registered in England No. 01234567 · VAT GB123456789"
            />
            <FormSection title="Controls" description="Who submits a requisition or purchase order can't approve it. Only switch this on if one person runs purchasing alone; every self-approval is marked in the approval history.">
              <SwitchField control={form.control} name="allowSelfApproval" label="Allow people to approve their own requests" />
            </FormSection>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
