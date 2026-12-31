"use client"

import { useForm, useFieldArray } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Plus, Trash2 } from "lucide-react"

import { bomSchema, type BomInput } from "@/lib/validations/manufacturing"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useCreateBom } from "@/hooks/use-manufacturing"
import { useProductsOptions } from "@/hooks/use-products"

export function BomForm() {
  const router = useRouter()
  const { data: productsData } = useProductsOptions()
  const createMutation = useCreateBom()

  const form = useForm<BomInput>({
    resolver: zodResolver(bomSchema),
    defaultValues: {
      productId: "",
      version: "1.0",
      components: [{ componentProductId: "", qtyPer: 1, uom: "EA" }],
      byProducts: [],
    },
  })

  const { fields, append, remove } = useFieldArray({ control: form.control, name: "components" })
  const byProductFields = useFieldArray({ control: form.control, name: "byProducts" })

  async function onSubmit(data: BomInput) {
    try {
      await createMutation.mutateAsync(data)
      toast.success("BOM created")
      router.push("/dashboard/manufacturing/boms")
    } catch {
      toast.error("Something went wrong — please try again")
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Finished product</CardTitle>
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
              name="version"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Version</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Components</CardTitle>
            <Button type="button" variant="outline" size="sm" onClick={() => append({ componentProductId: "", qtyPer: 1, uom: "EA" })}>
              <Plus className="size-4" /> Add component
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {fields.map((field, index) => (
              <div key={field.id} className="grid grid-cols-4 items-end gap-3">
                <FormField
                  control={form.control}
                  name={`components.${index}.componentProductId`}
                  render={({ field }) => (
                    <FormItem className="col-span-2">
                      <FormLabel>Component</FormLabel>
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
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`components.${index}.qtyPer`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Qty per unit</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          value={field.value ?? ""}
                          onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <div className="flex items-end gap-2">
                  <FormField
                    control={form.control}
                    name={`components.${index}.uom`}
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

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">By-products (optional)</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => byProductFields.append({ productId: "", qtyPer: 1, description: "" })}
            >
              <Plus className="size-4" /> Add by-product
            </Button>
          </CardHeader>
          {byProductFields.fields.length > 0 && (
            <CardContent className="space-y-3">
              {byProductFields.fields.map((field, index) => (
                <div key={field.id} className="grid grid-cols-12 items-end gap-3">
                  <FormField
                    control={form.control}
                    name={`byProducts.${index}.productId`}
                    render={({ field }) => (
                      <FormItem className="col-span-5">
                        <FormLabel>By-product</FormLabel>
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
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name={`byProducts.${index}.qtyPer`}
                    render={({ field }) => (
                      <FormItem className="col-span-2">
                        <FormLabel>Qty per unit</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            value={field.value ?? ""}
                            onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name={`byProducts.${index}.description`}
                    render={({ field }) => (
                      <FormItem className="col-span-4">
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Input placeholder="Steel offcuts" {...field} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <div className="col-span-1 flex justify-end">
                    <Button type="button" variant="ghost" size="icon-sm" onClick={() => byProductFields.remove(index)}>
                      <Trash2 className="size-4 text-danger" />
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          )}
        </Card>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? "Saving..." : "Create BOM"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
