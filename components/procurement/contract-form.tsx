"use client"

import { useState } from "react"
import { useFieldArray, useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Paperclip, Plus, Trash2 } from "lucide-react"

import { contractSchema, type ContractInput } from "@/lib/validations/procurement"
import {
  CURRENCIES,
  DISPUTE_RESOLUTION_SUGGESTIONS,
  GOVERNING_LAW_SUGGESTIONS,
  INCOTERMS_2020,
  PAYMENT_TERMS,
  UNITS_OF_MEASURE,
  toDateInput,
} from "@/lib/commerce"
import { Form } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { FormSection, NumberField, SelectField, SwitchField, TextAreaField, TextField } from "@/components/forms/fields"
import { useCreateContract, useUpdateContract, type ContractDetail } from "@/hooks/use-contracts"
import { useSuppliersOptions } from "@/hooks/use-suppliers"
import { useProductsOptions } from "@/hooks/use-products"
import { useCompanyProfile } from "@/hooks/use-organization"
import { useFileUpload } from "@/hooks/use-file-upload"

const num = (v: string | number | null | undefined) => (v === null || v === undefined ? undefined : Number(v))
const NONE = "__none"

function defaultsFrom(c: ContractDetail | undefined, currency: string): ContractInput {
  if (!c) {
    return {
      supplierId: "",
      title: "",
      type: "framework",
      startDate: toDateInput(new Date()),
      endDate: "",
      value: undefined,
      currency,
      terms: "",
      status: "ACTIVE",
      contractNumber: "",
      ownerName: "",
      paymentTerms: "",
      incoterm: "",
      incotermLocation: "",
      governingLaw: "",
      jurisdiction: "",
      disputeResolution: "",
      autoRenew: false,
      renewalTermMonths: 12,
      noticePeriodDays: 90,
      priceAdjustment: "",
      liabilityCap: undefined,
      penaltyClause: "",
      serviceLevels: "",
      buyerSignatoryName: "",
      buyerSignatoryTitle: "",
      supplierSignatoryName: "",
      supplierSignatoryTitle: "",
      signedAt: "",
      documentUrl: "",
      documentName: "",
      items: [],
    }
  }
  return {
    supplierId: c.supplierId,
    title: c.title,
    type: c.type,
    startDate: toDateInput(c.startDate),
    endDate: toDateInput(c.endDate),
    value: num(c.value),
    currency: c.currency ?? currency,
    terms: c.terms ?? "",
    status: c.status === "DRAFT" ? "DRAFT" : "ACTIVE",
    contractNumber: c.contractNumber ?? "",
    ownerName: c.ownerName ?? "",
    paymentTerms: c.paymentTerms ?? "",
    incoterm: c.incoterm ?? "",
    incotermLocation: c.incotermLocation ?? "",
    governingLaw: c.governingLaw ?? "",
    jurisdiction: c.jurisdiction ?? "",
    disputeResolution: c.disputeResolution ?? "",
    autoRenew: c.autoRenew,
    renewalTermMonths: c.renewalTermMonths ?? undefined,
    noticePeriodDays: c.noticePeriodDays ?? undefined,
    priceAdjustment: c.priceAdjustment ?? "",
    liabilityCap: num(c.liabilityCap),
    penaltyClause: c.penaltyClause ?? "",
    serviceLevels: c.serviceLevels ?? "",
    buyerSignatoryName: c.buyerSignatoryName ?? "",
    buyerSignatoryTitle: c.buyerSignatoryTitle ?? "",
    supplierSignatoryName: c.supplierSignatoryName ?? "",
    supplierSignatoryTitle: c.supplierSignatoryTitle ?? "",
    signedAt: toDateInput(c.signedAt),
    documentUrl: c.documentUrl ?? "",
    documentName: c.documentName ?? "",
    items: c.items.map((i) => ({
      productId: i.productId ?? "",
      description: i.description,
      unitPrice: Number(i.unitPrice),
      uom: i.uom ?? "EA",
      minQty: num(i.minQty),
      maxQty: num(i.maxQty),
      leadTimeDays: i.leadTimeDays ?? undefined,
    })),
  }
}

export function ContractForm({ contract }: { contract?: ContractDetail }) {
  const router = useRouter()
  const { data: profile } = useCompanyProfile()
  const { data: suppliersData } = useSuppliersOptions()
  const { data: productsData } = useProductsOptions()
  const createMutation = useCreateContract()
  const updateMutation = useUpdateContract(contract?.id ?? "")
  const { upload, isUploading } = useFileUpload()
  const [uploadKey] = useState(() => crypto.randomUUID())
  const isEdit = !!contract

  const form = useForm<ContractInput>({
    resolver: zodResolver(contractSchema),
    defaultValues: defaultsFrom(contract, profile.currency ?? "USD"),
  })
  const control = form.control
  const items = useFieldArray({ control, name: "items" })
  const itemValues = useWatch({ control, name: "items" })
  const autoRenew = useWatch({ control, name: "autoRenew" })
  const documentName = useWatch({ control, name: "documentName" })

  async function attach(file: File) {
    try {
      const { fileUrl, fileName } = await upload(file, "contract", contract?.id ?? uploadKey)
      form.setValue("documentUrl", fileUrl)
      form.setValue("documentName", fileName)
      toast.success("Signed copy attached")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed")
    }
  }

  function pickProduct(index: number, productId: string) {
    form.setValue(`items.${index}.productId`, productId)
    const p = productsData?.products.find((x) => x.id === productId)
    if (!p) return
    form.setValue(`items.${index}.description`, p.name, { shouldValidate: true })
    if (p.uom) form.setValue(`items.${index}.uom`, p.uom)
    if (p.cost) form.setValue(`items.${index}.unitPrice`, Number(p.cost))
  }

  async function onSubmit(data: ContractInput) {
    try {
      if (isEdit) {
        await updateMutation.mutateAsync(data)
        toast.success(contract.status === "DRAFT" ? "Contract saved" : `Amended: version ${contract.version + 1}`)
        router.push(`/dashboard/contracts/${contract.id}`)
      } else {
        const created = await createMutation.mutateAsync(data)
        toast.success("Contract created")
        router.push(`/dashboard/contracts/${created.id}`)
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong — please try again")
    }
  }

  const pending = createMutation.isPending || updateMutation.isPending

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <datalist id="governing-law">
          {GOVERNING_LAW_SUGGESTIONS.map((g) => (
            <option key={g} value={g} />
          ))}
        </datalist>
        <datalist id="dispute-resolution">
          {DISPUTE_RESOLUTION_SUGGESTIONS.map((g) => (
            <option key={g} value={g} />
          ))}
        </datalist>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Contract</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <FormSection title="Parties & identification">
              <TextField control={control} name="title" label="Title" placeholder="Annual steel supply framework" className="sm:col-span-2" />
              <TextField control={control} name="contractNumber" label="Contract number" placeholder="Generated if empty" />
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
                name="type"
                label="Type"
                allowEmpty={false}
                options={[
                  { value: "framework", label: "Framework agreement" },
                  { value: "purchase", label: "Purchase contract" },
                  { value: "service", label: "Service contract" },
                ]}
              />
              <TextField control={control} name="ownerName" label="Contract owner (internal)" />
              {(!isEdit || contract.status === "DRAFT") && (
                <SelectField
                  control={control}
                  name="status"
                  label="Status"
                  allowEmpty={false}
                  options={[
                    { value: "DRAFT", label: "Draft (under negotiation)" },
                    { value: "ACTIVE", label: "Active (in force)" },
                  ]}
                />
              )}
            </FormSection>

            <FormSection title="Term & renewal">
              <TextField control={control} name="startDate" label="Start date" type="date" />
              <TextField control={control} name="endDate" label="End date" type="date" />
              <NumberField control={control} name="noticePeriodDays" label="Notice period (days)" step="1" description="You're alerted when the contract enters this window." />
              <SwitchField control={control} name="autoRenew" label="Renews automatically" />
              {autoRenew && <NumberField control={control} name="renewalTermMonths" label="Renewal term (months)" step="1" />}
            </FormSection>

            <FormSection title="Commercial terms">
              <NumberField control={control} name="value" label="Contract value" />
              <SelectField control={control} name="currency" label="Currency" allowEmpty={false} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
              <SelectField control={control} name="paymentTerms" label="Payment terms" options={PAYMENT_TERMS.map((t) => ({ value: t.code, label: t.label }))} />
              <SelectField control={control} name="incoterm" label="Incoterm (2020)" options={INCOTERMS_2020.map((i) => ({ value: i.code, label: i.label }))} />
              <TextField control={control} name="incotermLocation" label="Named place" />
              <NumberField control={control} name="liabilityCap" label="Liability cap" />
            </FormSection>

            <FormSection title="Legal">
              <TextField control={control} name="governingLaw" label="Governing law" list="governing-law" />
              <TextField control={control} name="jurisdiction" label="Jurisdiction (courts)" placeholder="e.g. Courts of London" />
              <TextField control={control} name="disputeResolution" label="Dispute resolution" list="dispute-resolution" />
            </FormSection>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Clauses</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <TextAreaField control={control} name="terms" label="Scope and general terms" rows={5} className="sm:col-span-2" />
            <TextAreaField control={control} name="priceAdjustment" label="Price adjustment / indexation" rows={3} placeholder="e.g. Prices reviewed every 6 months against the LME index; max ±5%." />
            <TextAreaField control={control} name="serviceLevels" label="Service levels (SLAs / KPIs)" rows={3} placeholder="e.g. 98% on-time delivery; defect rate below 0.5%." />
            <TextAreaField control={control} name="penaltyClause" label="Penalties / liquidated damages" rows={3} placeholder="e.g. 0.5% of order value per day late, capped at 10%." className="sm:col-span-2" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Agreed price list</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-ink-faint">Purchase orders for these products are checked against these prices.</p>
            {items.fields.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[860px] text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                      <th className="px-2 py-2">Product</th>
                      <th className="px-2 py-2">Description</th>
                      <th className="w-28 px-2 py-2 text-right">Unit price</th>
                      <th className="w-24 px-2 py-2">Unit</th>
                      <th className="w-24 px-2 py-2 text-right">Min qty</th>
                      <th className="w-24 px-2 py-2 text-right">Max qty</th>
                      <th className="w-24 px-2 py-2 text-right">Lead days</th>
                      <th className="w-10 px-2 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {items.fields.map((field, index) => {
                      const v = itemValues?.[index]
                      const numInput = (key: "unitPrice" | "minQty" | "maxQty" | "leadTimeDays", label: string) => (
                        <Input
                          aria-label={label}
                          type="number"
                          min="0"
                          step="any"
                          className="h-8 text-right"
                          value={v?.[key] ?? ""}
                          onChange={(e) =>
                            form.setValue(`items.${index}.${key}`, (e.target.value === "" ? (key === "unitPrice" ? 0 : undefined) : Number(e.target.value)) as number)
                          }
                        />
                      )
                      return (
                        <tr key={field.id} className="border-b border-border last:border-0">
                          <td className="px-2 py-2">
                            <Select value={v?.productId || NONE} onValueChange={(val) => val && val !== NONE && pickProduct(index, val)}>
                              <SelectTrigger className="h-8 w-44">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value={NONE}>Free text</SelectItem>
                                {productsData?.products.map((p) => (
                                  <SelectItem key={p.id} value={p.id}>
                                    {p.sku} · {p.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </td>
                          <td className="px-2 py-2">
                            <Input
                              aria-label="Description"
                              className="h-8"
                              value={v?.description ?? ""}
                              onChange={(e) => form.setValue(`items.${index}.description`, e.target.value, { shouldValidate: true })}
                            />
                          </td>
                          <td className="px-2 py-2">{numInput("unitPrice", "Unit price")}</td>
                          <td className="px-2 py-2">
                            <Select value={v?.uom || "EA"} onValueChange={(val) => val && form.setValue(`items.${index}.uom`, val)}>
                              <SelectTrigger className="h-8 w-full">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {UNITS_OF_MEASURE.map((u) => (
                                  <SelectItem key={u} value={u}>
                                    {u}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </td>
                          <td className="px-2 py-2">{numInput("minQty", "Minimum quantity")}</td>
                          <td className="px-2 py-2">{numInput("maxQty", "Maximum quantity")}</td>
                          <td className="px-2 py-2">{numInput("leadTimeDays", "Lead time days")}</td>
                          <td className="px-2 py-2">
                            <Button type="button" size="icon" variant="ghost" className="size-8" aria-label="Remove item" onClick={() => items.remove(index)}>
                              <Trash2 className="size-4" />
                            </Button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <Button type="button" variant="outline" size="sm" onClick={() => items.append({ productId: "", description: "", unitPrice: 0, uom: "EA" })}>
              <Plus className="size-4" /> Add price
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Signatures</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <FormSection title="Signatories">
              <TextField control={control} name="buyerSignatoryName" label="Our signatory" />
              <TextField control={control} name="buyerSignatoryTitle" label="Title" />
              <TextField control={control} name="signedAt" label="Signed on" type="date" />
              <TextField control={control} name="supplierSignatoryName" label="Supplier signatory" />
              <TextField control={control} name="supplierSignatoryTitle" label="Title" />
            </FormSection>
            <div className="space-y-1.5">
              <Label htmlFor="contract-file">Signed copy (PDF)</Label>
              <Input
                id="contract-file"
                type="file"
                accept="application/pdf,image/*"
                disabled={isUploading}
                className="max-w-md"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) void attach(file)
                }}
              />
              {documentName && (
                <p className="flex items-center gap-1 text-xs text-ink-muted">
                  <Paperclip className="size-3" /> {documentName}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending || isUploading}>
            {pending ? "Saving..." : isEdit ? (contract.status === "DRAFT" ? "Save contract" : "Save amendment") : "Create contract"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
