"use client"

import { useForm, useFieldArray } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"

import { quotationSchema, type QuotationInput } from "@/lib/validations/procurement"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useSubmitQuotation, type RfqDetail } from "@/hooks/use-rfqs"

function numberInputProps(field: { value: number | undefined; onChange: (v: number | undefined) => void }) {
  return {
    value: field.value ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      field.onChange(e.target.value === "" ? undefined : Number(e.target.value)),
  }
}

export function QuotationForm({ rfq, onDone }: { rfq: RfqDetail; onDone: () => void }) {
  const submitMutation = useSubmitQuotation(rfq.id)

  const form = useForm<QuotationInput>({
    resolver: zodResolver(quotationSchema),
    defaultValues: {
      supplierId: rfq.invites[0]?.supplier.id ?? "",
      currency: "USD",
      validUntil: "",
      originInlandCost: undefined,
      freightCost: undefined,
      insuranceCost: undefined,
      dutyCost: undefined,
      portChargesCost: undefined,
      destinationInlandCost: undefined,
      lines: rfq.lines.map((line) => ({ rfqLineId: line.id, unitPrice: 0, leadTimeDays: undefined, moq: undefined })),
    },
  })

  const { fields } = useFieldArray({ control: form.control, name: "lines" })

  async function onSubmit(data: QuotationInput) {
    try {
      await submitMutation.mutateAsync(data)
      toast.success("Quotation recorded")
      onDone()
    } catch {
      toast.error("Something went wrong — please try again")
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 rounded-xl border border-border p-4">
        <div className="grid gap-4 sm:grid-cols-4">
          <FormField
            control={form.control}
            name="supplierId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Supplier</FormLabel>
                <Select value={field.value} onValueChange={(v) => v && field.onChange(v)}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {rfq.invites.map((invite) => (
                      <SelectItem key={invite.supplier.id} value={invite.supplier.id}>
                        {invite.supplier.name}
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
            name="validUntil"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Valid until</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
              </FormItem>
            )}
          />
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium text-ink">Landed cost breakdown (optional)</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <FormField
              control={form.control}
              name="originInlandCost"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs">Origin inland</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" {...field} {...numberInputProps(field)} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="freightCost"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs">Int&apos;l freight</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" {...field} {...numberInputProps(field)} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="insuranceCost"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs">Insurance</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" {...field} {...numberInputProps(field)} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="dutyCost"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs">Duty/tax</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" {...field} {...numberInputProps(field)} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="portChargesCost"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs">Port charges</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" {...field} {...numberInputProps(field)} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="destinationInlandCost"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs">Dest. inland</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" {...field} {...numberInputProps(field)} />
                  </FormControl>
                </FormItem>
              )}
            />
          </div>
        </div>

        <div className="space-y-2">
          {fields.map((field, index) => (
            <div key={field.id} className="grid grid-cols-4 items-end gap-3">
              <p className="col-span-1 text-sm text-ink-muted">{rfq.lines[index]?.description}</p>
              <FormField
                control={form.control}
                name={`lines.${index}.unitPrice`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Unit price</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" {...field} {...numberInputProps(field)} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name={`lines.${index}.leadTimeDays`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Lead time (days)</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} {...numberInputProps(field)} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name={`lines.${index}.moq`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>MOQ</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} {...numberInputProps(field)} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>
          ))}
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitMutation.isPending}>
            {submitMutation.isPending ? "Saving..." : "Record quotation"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
