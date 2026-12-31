"use client"

import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import {
  productionOrderSchema,
  PRODUCTION_TYPES,
  PRODUCTION_PRIORITIES,
  SCHEDULING_MODES,
  MATERIAL_RESERVATION_MODES,
  type ProductionOrderInput,
} from "@/lib/validations/manufacturing"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useCreateProductionOrder, useBomsOptions, useRoutingsOptions, useMaterialCheckPreview } from "@/hooks/use-manufacturing"
import { useWarehousesOptions } from "@/hooks/use-warehouses"

const PRODUCTION_TYPE_LABELS: Record<(typeof PRODUCTION_TYPES)[number], string> = {
  STANDARD: "Standard Production",
  MAKE_TO_ORDER: "Make-to-Order",
  REWORK: "Rework",
  PROTOTYPE: "Prototype",
}

const SCHEDULING_MODE_LABELS: Record<(typeof SCHEDULING_MODES)[number], string> = {
  FORWARD: "Forward Scheduling",
  BACKWARD: "Backward Scheduling",
  MANUAL: "Manual Scheduling",
}

const MATERIAL_RESERVATION_MODE_LABELS: Record<(typeof MATERIAL_RESERVATION_MODES)[number], string> = {
  AUTOMATIC: "Reserve automatically",
  MANUAL: "Reserve manually",
  NOT_YET: "Do not reserve yet",
}

export function ProductionOrderForm() {
  const router = useRouter()
  const { data: bomsData } = useBomsOptions()
  const { data: routingsData } = useRoutingsOptions()
  const { data: warehousesData } = useWarehousesOptions()
  const createMutation = useCreateProductionOrder()

  const form = useForm<ProductionOrderInput>({
    resolver: zodResolver(productionOrderSchema),
    defaultValues: {
      productId: "",
      bomId: "",
      routingId: "",
      warehouseId: "",
      finishedGoodsWarehouseId: "",
      qty: 1,
      productionType: "STANDARD",
      priority: "NORMAL",
      schedulingMode: "MANUAL",
      materialReservationMode: "NOT_YET",
      plannedStartDate: "",
      plannedCompletionDate: "",
      customerDeliveryDate: "",
    },
  })

  const bomId = form.watch("bomId")
  const warehouseId = form.watch("warehouseId")
  const qty = form.watch("qty")
  const productId = form.watch("productId")

  const { data: availability, isFetching: isCheckingAvailability } = useMaterialCheckPreview(bomId, warehouseId, qty)
  const routingsForProduct = routingsData?.routings.filter((r) => r.productId === productId) ?? []

  async function onSubmit(data: ProductionOrderInput) {
    try {
      const created = await createMutation.mutateAsync(data)
      toast.success("Production order created")
      router.push(`/dashboard/manufacturing/production-orders/${created.id}`)
    } catch {
      toast.error("Something went wrong — please try again")
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Production information</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="bomId"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>BOM (finished product)</FormLabel>
                  <Select
                    value={field.value || "__none"}
                    onValueChange={(v) => {
                      const next = v && v !== "__none" ? v : ""
                      field.onChange(next)
                      const bom = bomsData?.boms.find((b) => b.id === next)
                      if (bom) form.setValue("productId", bom.productId)
                      form.setValue("routingId", "")
                    }}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="__none">Select a BOM</SelectItem>
                      {bomsData?.boms.map((b) => (
                        <SelectItem key={b.id} value={b.id}>
                          {b.product.name} (v{b.version})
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
              name="routingId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Routing / production version</FormLabel>
                  <Select value={field.value || "__none"} onValueChange={(v) => field.onChange(v === "__none" ? "" : v)}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="__none">None — no operations generated</SelectItem>
                      {routingsForProduct.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="productionType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Production type</FormLabel>
                  <Select value={field.value} onValueChange={(v) => v && field.onChange(v)}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {PRODUCTION_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {PRODUCTION_TYPE_LABELS[t]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="priority"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Priority</FormLabel>
                  <Select value={field.value} onValueChange={(v) => v && field.onChange(v)}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {PRODUCTION_PRIORITIES.map((p) => (
                        <SelectItem key={p} value={p} className="capitalize">
                          {p.toLowerCase()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="qty"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Quantity to produce</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      value={field.value ?? ""}
                      onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Facility & inventory</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="warehouseId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Production warehouse (raw materials)</FormLabel>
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
            <FormField
              control={form.control}
              name="finishedGoodsWarehouseId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Finished goods warehouse (optional)</FormLabel>
                  <Select value={field.value || "__none"} onValueChange={(v) => field.onChange(v === "__none" ? "" : v)}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="__none">Same as production warehouse</SelectItem>
                      {warehousesData?.warehouses.map((w) => (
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
              name="materialReservationMode"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>Material reservation</FormLabel>
                  <Select value={field.value} onValueChange={(v) => v && field.onChange(v)}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {MATERIAL_RESERVATION_MODES.map((m) => (
                        <SelectItem key={m} value={m}>
                          {MATERIAL_RESERVATION_MODE_LABELS[m]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Production schedule</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="plannedStartDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Planned start date</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="plannedCompletionDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Planned completion date</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="customerDeliveryDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Customer delivery date (optional)</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="schedulingMode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Scheduling mode</FormLabel>
                  <Select value={field.value} onValueChange={(v) => v && field.onChange(v)}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {SCHEDULING_MODES.map((m) => (
                        <SelectItem key={m} value={m}>
                          {SCHEDULING_MODE_LABELS[m]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        {bomId && warehouseId && qty > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Material requirements</CardTitle>
              <CardDescription>Calculated live from the selected BOM, quantity, and warehouse.</CardDescription>
            </CardHeader>
            <CardContent>
              {isCheckingAvailability ? (
                <p className="text-sm text-ink-faint">Checking availability...</p>
              ) : availability ? (
                <div className="space-y-2">
                  {availability.hasShortfall && <StatusBadge label="Material shortfall" tone="danger" />}
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                          <th className="px-2 py-2">Component</th>
                          <th className="px-2 py-2">Required</th>
                          <th className="px-2 py-2">Available</th>
                          <th className="px-2 py-2">Shortage</th>
                          <th className="px-2 py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {availability.lines.map((l) => (
                          <tr key={l.componentProductId} className="border-b border-border last:border-0">
                            <td className="px-2 py-2 text-ink">
                              {l.name} <span className="text-ink-faint">({l.sku})</span>
                            </td>
                            <td className="px-2 py-2 tabular-nums text-ink-muted">{l.required}</td>
                            <td className="px-2 py-2 tabular-nums text-ink-muted">{l.available}</td>
                            <td className="px-2 py-2 tabular-nums">
                              {l.shortfall > 0 ? <span className="font-medium text-danger">{l.shortfall}</span> : "0"}
                            </td>
                            <td className="px-2 py-2">
                              {l.shortfall > 0 ? (
                                <StatusBadge label="Shortage" tone="danger" />
                              ) : (
                                <StatusBadge label="Available" tone="success" />
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        )}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? "Saving..." : "Create production order"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
