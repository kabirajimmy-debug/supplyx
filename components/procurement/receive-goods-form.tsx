"use client"

import { useForm, useFieldArray } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"

import { goodsReceiptSchema, type GoodsReceiptInput } from "@/lib/validations/procurement"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useReceiveGoods, type PurchaseOrderDetail } from "@/hooks/use-purchase-orders"
import { useWarehousesOptions } from "@/hooks/use-warehouses"

export function ReceiveGoodsForm({ po, onDone }: { po: PurchaseOrderDetail; onDone: () => void }) {
  const receiveMutation = useReceiveGoods(po.id)
  const { data: warehousesData } = useWarehousesOptions()

  const form = useForm<GoodsReceiptInput>({
    resolver: zodResolver(goodsReceiptSchema),
    defaultValues: {
      warehouseId: "",
      notes: "",
      lines: po.lines.map((line) => ({
        poLineId: line.id,
        qtyReceived: Math.max(Number(line.qty) - Number(line.receivedQty), 0),
        condition: "good",
      })),
    },
  })

  const { fields } = useFieldArray({ control: form.control, name: "lines" })

  async function onSubmit(data: GoodsReceiptInput) {
    try {
      await receiveMutation.mutateAsync(data)
      toast.success("Goods receipt recorded — inventory updated")
      onDone()
    } catch {
      toast.error("Something went wrong — please try again")
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 rounded-xl border border-border p-4">
        <FormField
          control={form.control}
          name="warehouseId"
          render={({ field }) => (
            <FormItem className="max-w-xs">
              <FormLabel>Receiving warehouse</FormLabel>
              <Select value={field.value || "__none"} onValueChange={(v) => v && v !== "__none" && field.onChange(v)}>
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="__none" disabled>
                    Select a warehouse
                  </SelectItem>
                  {warehousesData?.warehouses.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        {fields.map((field, index) => (
          <div key={field.id} className="grid grid-cols-3 items-end gap-3">
            <p className="text-sm text-ink-muted">
              {po.lines[index]?.description} (ordered {po.lines[index]?.qty}, received so far {po.lines[index]?.receivedQty})
            </p>
            <FormField
              control={form.control}
              name={`lines.${index}.qtyReceived`}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Qty received now</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      value={field.value ?? ""}
                      onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name={`lines.${index}.condition`}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Condition</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
          </div>
        ))}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" disabled={receiveMutation.isPending}>
            {receiveMutation.isPending ? "Saving..." : "Record receipt"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
