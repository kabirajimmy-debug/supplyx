"use client"

import { useForm, useFieldArray } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Plus, Trash2 } from "lucide-react"

import { requisitionSchema, type RequisitionInput } from "@/lib/validations/procurement"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useCreateRequisition } from "@/hooks/use-requisitions"
import { useProductsOptions } from "@/hooks/use-products"
import { QuoteExtractionPanel } from "@/components/ai/quote-extraction-panel"
import type { ExtractedQuote } from "@/hooks/use-ai"

function numberInputProps(field: { value: number | undefined; onChange: (v: number | undefined) => void }) {
  return {
    value: field.value ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      field.onChange(e.target.value === "" ? undefined : Number(e.target.value)),
  }
}

export function RequisitionForm() {
  const router = useRouter()
  const { data: productsData } = useProductsOptions()
  const createMutation = useCreateRequisition()

  const form = useForm<RequisitionInput>({
    resolver: zodResolver(requisitionSchema),
    defaultValues: {
      department: "",
      currency: "USD",
      justification: "",
      lines: [{ productId: "", description: "", qty: 1, uom: "EA", targetPrice: undefined }],
    },
  })

  const { fields, append, remove, replace } = useFieldArray({ control: form.control, name: "lines" })

  function applyExtractedQuote(extracted: ExtractedQuote) {
    replace(
      extracted.lines.map((l) => ({
        productId: "",
        description: l.description,
        qty: l.qty,
        uom: "EA",
        targetPrice: l.unitPrice,
      }))
    )
    if (extracted.currency) form.setValue("currency", extracted.currency)
    if (extracted.supplierNameGuess && !form.getValues("justification")) {
      form.setValue("justification", `Quote received from ${extracted.supplierNameGuess}`)
    }
  }

  async function onSubmit(data: RequisitionInput) {
    try {
      const created = await createMutation.mutateAsync(data)
      toast.success("Requisition created")
      router.push(`/dashboard/procurement/requisitions/${(created as { id: string }).id}`)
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
              name="department"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Department</FormLabel>
                  <FormControl>
                    <Input placeholder="Operations" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="currency"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Currency</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="justification"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>Justification</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Lines</CardTitle>
            <div className="flex gap-2">
              <QuoteExtractionPanel onApply={applyExtractedQuote} />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => append({ productId: "", description: "", qty: 1, uom: "EA", targetPrice: undefined })}
              >
                <Plus className="size-4" /> Add line
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {fields.map((field, index) => (
              <div key={field.id} className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-5">
                <FormField
                  control={form.control}
                  name={`lines.${index}.productId`}
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Product (optional)</FormLabel>
                      <Select
                        value={field.value || "__none"}
                        onValueChange={(v) => {
                          const next = v && v !== "__none" ? v : ""
                          field.onChange(next)
                          const product = productsData?.products.find((p) => p.id === next)
                          if (product) form.setValue(`lines.${index}.description`, product.name)
                        }}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="__none">Freeform item</SelectItem>
                          {productsData?.products.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.sku} — {p.name}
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
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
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
                        <Input type="number" {...field} {...numberInputProps(field)} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`lines.${index}.uom`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>UOM</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`lines.${index}.targetPrice`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Target price</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" {...field} {...numberInputProps(field)} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <div className="flex items-end">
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
            {createMutation.isPending ? "Saving..." : "Create requisition"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
