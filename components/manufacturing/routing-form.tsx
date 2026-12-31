"use client"

import { useForm, useFieldArray } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Plus, Trash2 } from "lucide-react"

import { routingSchema, type RoutingInput } from "@/lib/validations/manufacturing"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useCreateRouting, useWorkCentersOptions } from "@/hooks/use-manufacturing"
import { useProductsOptions } from "@/hooks/use-products"

export function RoutingForm() {
  const router = useRouter()
  const { data: productsData } = useProductsOptions()
  const { data: workCentersData } = useWorkCentersOptions()
  const createMutation = useCreateRouting()

  const form = useForm<RoutingInput>({
    resolver: zodResolver(routingSchema),
    defaultValues: {
      productId: "",
      name: "",
      steps: [{ stepOrder: 1, workCenterId: "", description: "", standardMinutes: undefined }],
    },
  })

  const { fields, append, remove } = useFieldArray({ control: form.control, name: "steps" })

  async function onSubmit(data: RoutingInput) {
    try {
      await createMutation.mutateAsync({ ...data, steps: data.steps.map((s, i) => ({ ...s, stepOrder: i + 1 })) })
      toast.success("Routing created")
      router.push("/dashboard/manufacturing/routings")
    } catch {
      toast.error("Something went wrong — please try again")
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Routing</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="productId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Product</FormLabel>
                  <Select value={field.value || "__none"} onValueChange={(v) => v && v !== "__none" && field.onChange(v)}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="__none" disabled>
                        Select a product
                      </SelectItem>
                      {productsData?.products.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.sku} — {p.name}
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
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Routing name</FormLabel>
                  <FormControl>
                    <Input placeholder="FRAME-ASSEMBLY-01" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Operations</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => append({ stepOrder: fields.length + 1, workCenterId: "", description: "", standardMinutes: undefined })}
            >
              <Plus className="size-4" /> Add operation
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {fields.map((field, index) => (
              <div key={field.id} className="grid grid-cols-12 items-end gap-3">
                <span className="col-span-1 pb-2 text-sm font-semibold text-ink-muted">{index + 1}</span>
                <FormField
                  control={form.control}
                  name={`steps.${index}.description`}
                  render={({ field }) => (
                    <FormItem className="col-span-4">
                      <FormLabel>Operation</FormLabel>
                      <FormControl>
                        <Input placeholder="Cutting" {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`steps.${index}.workCenterId`}
                  render={({ field }) => (
                    <FormItem className="col-span-4">
                      <FormLabel>Work center</FormLabel>
                      <Select value={field.value || "__none"} onValueChange={(v) => v && v !== "__none" && field.onChange(v)}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="__none" disabled>
                            Select work center
                          </SelectItem>
                          {workCentersData?.workCenters.map((w) => (
                            <SelectItem key={w.id} value={w.id}>
                              {w.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`steps.${index}.standardMinutes`}
                  render={({ field }) => (
                    <FormItem className="col-span-2">
                      <FormLabel>Minutes</FormLabel>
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
                <div className="col-span-1 flex justify-end">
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
            {createMutation.isPending ? "Saving..." : "Create routing"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
