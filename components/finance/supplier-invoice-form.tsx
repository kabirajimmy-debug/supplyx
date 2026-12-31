"use client"

import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"

import { supplierInvoiceSchema, type SupplierInvoiceInput } from "@/lib/validations/finance"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useCreateSupplierInvoice } from "@/hooks/use-finance"
import { useSuppliersOptions } from "@/hooks/use-suppliers"
import { usePurchaseOrdersOptions } from "@/hooks/use-purchase-orders"

export function SupplierInvoiceForm() {
  const { data: suppliersData } = useSuppliersOptions()
  const { data: posData } = usePurchaseOrdersOptions()
  const createMutation = useCreateSupplierInvoice()

  const form = useForm<SupplierInvoiceInput>({
    resolver: zodResolver(supplierInvoiceSchema),
    defaultValues: { supplierId: "", poId: "", invoiceNumber: "", amount: 0, currency: "USD", dueDate: "", lines: [] },
  })

  async function onSubmit(data: SupplierInvoiceInput) {
    try {
      await createMutation.mutateAsync(data)
      toast.success("Supplier invoice recorded")
      form.reset()
    } catch {
      toast.error("Something went wrong")
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-3 sm:grid-cols-5">
        <FormField
          control={form.control}
          name="supplierId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Supplier</FormLabel>
              <Select value={field.value || "__none"} onValueChange={(v) => v && v !== "__none" && field.onChange(v)}>
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="__none" disabled>
                    Select
                  </SelectItem>
                  {suppliersData?.suppliers.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="poId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>PO (optional)</FormLabel>
              <Select value={field.value || "__none"} onValueChange={(v) => field.onChange(v && v !== "__none" ? v : "")}>
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="__none">None</SelectItem>
                  {posData?.purchaseOrders.map((po) => (
                    <SelectItem key={po.id} value={po.id}>
                      {po.poNumber}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="invoiceNumber"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Invoice #</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="amount"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Amount</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  step="0.01"
                  value={field.value ?? ""}
                  onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex items-end">
          <Button type="submit" size="sm" disabled={createMutation.isPending}>
            {createMutation.isPending ? "Saving..." : "Record invoice"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
