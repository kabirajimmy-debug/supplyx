"use client"

import { useForm, useFieldArray } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { Plus, Trash2 } from "lucide-react"

import { rfqSchema, type RfqInput } from "@/lib/validations/procurement"
import { INCOTERMS } from "@/lib/validations/logistics"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useCreateRfq } from "@/hooks/use-rfqs"
import { useSuppliersOptions } from "@/hooks/use-suppliers"
import { useProductsOptions } from "@/hooks/use-products"

export function RfqForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const requisitionId = searchParams.get("requisitionId") ?? ""
  const { data: suppliersData } = useSuppliersOptions()
  const { data: productsData } = useProductsOptions()
  const createMutation = useCreateRfq()

  const form = useForm<RfqInput>({
    resolver: zodResolver(rfqSchema),
    defaultValues: {
      title: "",
      requisitionId,
      dueDate: "",
      deliveryLocation: "",
      requiredDeliveryDate: "",
      paymentTermsRequested: "",
      incoterm: "",
      quotationValidityDays: undefined,
      visibility: "PRIVATE",
      supplierIds: [],
      lines: [{ productId: "", description: "", specification: "", qty: 1, uom: "EA" }],
    },
  })

  const { fields, append, remove } = useFieldArray({ control: form.control, name: "lines" })
  const selectedSupplierIds = form.watch("supplierIds")

  async function onSubmit(data: RfqInput) {
    try {
      const created = await createMutation.mutateAsync(data)
      toast.success("RFQ created")
      router.push(`/dashboard/procurement/rfqs/${(created as { id: string }).id}`)
    } catch {
      toast.error("Something went wrong — please try again")
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input placeholder="Q3 fastener sourcing" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="dueDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Quotation due date</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="deliveryLocation"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Delivery location</FormLabel>
                  <FormControl>
                    <Input placeholder="Kampala, Uganda" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="requiredDeliveryDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Required delivery date</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="paymentTermsRequested"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Payment terms requested</FormLabel>
                  <FormControl>
                    <Input placeholder="30% deposit, balance on delivery" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="incoterm"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Incoterm (if importing)</FormLabel>
                  <Select value={field.value || "__none"} onValueChange={(v) => field.onChange(v === "__none" ? "" : v)}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="__none">Not applicable</SelectItem>
                      {INCOTERMS.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="quotationValidityDays"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Required quotation validity (days)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      value={field.value ?? ""}
                      onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="visibility"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Trading Community visibility</FormLabel>
                  <Select value={field.value ?? "PRIVATE"} onValueChange={(v) => v && field.onChange(v)}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="PRIVATE">Private — invited suppliers only</SelectItem>
                      <SelectItem value="COMMUNITY">Community — also open to any platform organization</SelectItem>
                      <SelectItem value="SELECTED_PARTNERS">Selected partners</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Invite suppliers</CardTitle>
          </CardHeader>
          <CardContent>
            {form.formState.errors.supplierIds && (
              <p className="mb-2 text-xs font-medium text-destructive">{form.formState.errors.supplierIds.message}</p>
            )}
            <div className="grid gap-2 sm:grid-cols-2">
              {suppliersData?.suppliers.map((s) => (
                <label key={s.id} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm">
                  <Checkbox
                    checked={selectedSupplierIds.includes(s.id)}
                    onCheckedChange={(checked) => {
                      const next = checked
                        ? [...selectedSupplierIds, s.id]
                        : selectedSupplierIds.filter((id) => id !== s.id)
                      form.setValue("supplierIds", next, { shouldValidate: true })
                    }}
                  />
                  <span className="text-ink">
                    {s.name} <span className="text-ink-muted">({s.country})</span>
                  </span>
                </label>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Lines</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => append({ productId: "", description: "", specification: "", qty: 1, uom: "EA" })}
            >
              <Plus className="size-4" /> Add line
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {fields.map((field, index) => (
              <div key={field.id} className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-4">
                <FormField
                  control={form.control}
                  name={`lines.${index}.productId`}
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Product (optional)</FormLabel>
                      <Select
                        value={field.value || "__none"}
                        onValueChange={(v) => {
                          const productId = v === "__none" ? "" : String(v)
                          field.onChange(productId)
                          const product = productsData?.products.find((p) => p.id === productId)
                          if (product) {
                            form.setValue(`lines.${index}.description`, product.name)
                            if (product.uom) form.setValue(`lines.${index}.uom`, product.uom)
                          }
                        }}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Link to a product, or leave freeform below" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="__none">Freeform — no linked product</SelectItem>
                          {productsData?.products.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.name} ({p.sku})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`lines.${index}.description`}
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Input placeholder="Search or type freeform" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`lines.${index}.specification`}
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Specification</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. thickness, width, grade" {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`lines.${index}.qty`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Qty</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          value={field.value ?? ""}
                          onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex items-end gap-2">
                  <FormField
                    control={form.control}
                    name={`lines.${index}.uom`}
                    render={({ field }) => (
                      <FormItem className="flex-1">
                        <FormLabel>UOM</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  {fields.length > 1 && (
                    <Button type="button" variant="ghost" size="icon-sm" onClick={() => remove(index)}>
                      <Trash2 className="size-4 text-danger" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? "Saving..." : "Create RFQ"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
