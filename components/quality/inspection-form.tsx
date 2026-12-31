"use client"

import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"

import { inspectionSchema, type InspectionInput } from "@/lib/validations/quality"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useCreateInspection } from "@/hooks/use-quality"
import { useSuppliersOptions } from "@/hooks/use-suppliers"
import { useProductsOptions } from "@/hooks/use-products"

export function InspectionForm() {
  const createMutation = useCreateInspection()
  const { data: suppliersData } = useSuppliersOptions()
  const { data: productsData } = useProductsOptions()

  const form = useForm<InspectionInput>({
    resolver: zodResolver(inspectionSchema),
    defaultValues: {
      type: "INCOMING",
      referenceType: "GoodsReceipt",
      referenceId: "",
      result: "PASS",
      notes: "",
      supplierId: "",
      productId: "",
    },
  })

  const type = form.watch("type")

  async function onSubmit(data: InspectionInput) {
    try {
      await createMutation.mutateAsync({
        ...data,
        referenceType: type === "INCOMING" ? "GoodsReceipt" : "ProductionOrder",
      })
      toast.success(data.result === "FAIL" ? "Inspection recorded — a non-conformance was opened" : "Inspection recorded")
      form.reset()
    } catch {
      toast.error("Something went wrong — please try again")
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-3 sm:grid-cols-3">
        <FormField
          control={form.control}
          name="type"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Type</FormLabel>
              <Select value={field.value} onValueChange={(v) => v && field.onChange(v)}>
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="INCOMING">Incoming (Goods Receipt)</SelectItem>
                  <SelectItem value="IN_PROCESS">In-process (Production Order)</SelectItem>
                  <SelectItem value="FINAL">Final (Production Order)</SelectItem>
                </SelectContent>
              </Select>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="referenceId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{type === "INCOMING" ? "Goods Receipt ID" : "Production Order ID"}</FormLabel>
              <FormControl>
                <Input {...field} placeholder="Paste the record's id" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="result"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Result</FormLabel>
              <Select value={field.value} onValueChange={(v) => v && field.onChange(v)}>
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="PASS">Pass</SelectItem>
                  <SelectItem value="FAIL">Fail</SelectItem>
                </SelectContent>
              </Select>
            </FormItem>
          )}
        />
        {type === "INCOMING" && (
          <FormField
            control={form.control}
            name="supplierId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Supplier (for quality scoring)</FormLabel>
                <Select value={field.value || "__none"} onValueChange={(v) => field.onChange(v && v !== "__none" ? v : "")}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="__none">None</SelectItem>
                    {suppliersData?.suppliers.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormItem>
            )}
          />
        )}
        <FormField
          control={form.control}
          name="productId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Product</FormLabel>
              <Select value={field.value || "__none"} onValueChange={(v) => field.onChange(v && v !== "__none" ? v : "")}>
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="__none">None</SelectItem>
                  {productsData?.products.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.sku}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem className="sm:col-span-3">
              <FormLabel>Notes</FormLabel>
              <FormControl>
                <Textarea rows={2} {...field} />
              </FormControl>
            </FormItem>
          )}
        />
        <div className="sm:col-span-3">
          <Button type="submit" size="sm" disabled={createMutation.isPending}>
            {createMutation.isPending ? "Saving..." : "Record inspection"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
