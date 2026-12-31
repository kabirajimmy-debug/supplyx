"use client"

import { useForm, useFieldArray } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Plus, Trash2 } from "lucide-react"

import { shipmentSchema, INCOTERMS, SHIPMENT_TYPES, CUSTOMS_REGIMES, type ShipmentInput } from "@/lib/validations/logistics"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useCreateShipment } from "@/hooks/use-shipments"
import { usePurchaseOrdersOptions } from "@/hooks/use-purchase-orders"
import { useCarrierOptions } from "@/hooks/use-carriers"
import { useProductsOptions } from "@/hooks/use-products"
import { useHsCodesOptions, type HsCodeLookupResult } from "@/hooks/use-hs-codes"
import { HsCodeInput } from "@/components/logistics/hs-code-input"

export function ShipmentForm() {
  const router = useRouter()
  const { data: posData } = usePurchaseOrdersOptions()
  const { data: carriersData } = useCarrierOptions()
  const { data: productsData } = useProductsOptions()
  const { data: hsCodesData } = useHsCodesOptions()
  const createMutation = useCreateShipment()

  const form = useForm<ShipmentInput>({
    resolver: zodResolver(shipmentSchema),
    defaultValues: {
      poId: "",
      carrierId: "",
      freightForwarderId: "",
      mode: "sea",
      shipmentType: "",
      priority: "NORMAL",
      customerName: "",
      bookingReference: "",
      incoterm: "",
      incotermLocation: "",
      originPort: "",
      destPort: "",
      etd: "",
      eta: "",
      trackingRef: "",
      originCountry: "",
      originCity: "",
      originFacility: "",
      originAddress: "",
      destCountry: "",
      destCity: "",
      destFacility: "",
      destAddress: "",
      customsDeclarationNumber: "",
      customsRegime: "",
      customsStatus: "",
      customsOffice: "",
      customsProcedureCode: "",
      customsBroker: "",
      customsClearanceDate: "",
      masterBlNumber: "",
      houseBlNumber: "",
      containers: [{ containerNo: "", sealNo: "", containerType: "", containerSize: "" }],
      cargoLines: [{ productId: "", description: "", qty: 1, unit: "EA", hsCode: "", hsDescription: "", countryOfOrigin: "", dangerousGoods: false }],
    },
  })

  const containerFields = useFieldArray({ control: form.control, name: "containers" })
  const cargoFields = useFieldArray({ control: form.control, name: "cargoLines" })

  async function onSubmit(data: ShipmentInput) {
    try {
      const created = await createMutation.mutateAsync(data)
      toast.success("Shipment created")
      router.push(`/dashboard/logistics/shipments/${(created as { id: string }).id}`)
    } catch {
      toast.error("Something went wrong — please try again")
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Shipment information</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="shipmentType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Shipment type</FormLabel>
                  <Select value={field.value || "__none"} onValueChange={(v) => field.onChange(v === "__none" ? "" : (v ?? ""))}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="__none">Select type</SelectItem>
                      {SHIPMENT_TYPES.map((t) => (
                        <SelectItem key={t} value={t} className="capitalize">
                          {t.toLowerCase()}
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
                      <SelectItem value="NORMAL">Normal</SelectItem>
                      <SelectItem value="URGENT">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="customerName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Customer</FormLabel>
                  <FormControl>
                    <Input placeholder="ABC Manufacturing" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="bookingReference"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Booking reference</FormLabel>
                  <FormControl>
                    <Input placeholder="BK-12345" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="poId"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>Purchase order (optional)</FormLabel>
                  <Select value={field.value || "__none"} onValueChange={(v) => field.onChange(v === "__none" ? "" : (v ?? ""))}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="__none">No linked PO</SelectItem>
                      {posData?.purchaseOrders.map((po) => (
                        <SelectItem key={po.id} value={po.id}>
                          {po.poNumber} — {po.supplier.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="carrierId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Carrier (optional)</FormLabel>
                  <Select value={field.value || "__none"} onValueChange={(v) => field.onChange(v === "__none" ? "" : (v ?? ""))}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="__none">Not assigned</SelectItem>
                      {carriersData?.carriers.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="freightForwarderId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Freight forwarder (optional)</FormLabel>
                  <Select value={field.value || "__none"} onValueChange={(v) => field.onChange(v === "__none" ? "" : (v ?? ""))}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="__none">Not assigned</SelectItem>
                      {carriersData?.carriers.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="mode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Mode</FormLabel>
                  <Select value={field.value} onValueChange={(v) => v && field.onChange(v)}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="sea">Sea</SelectItem>
                      <SelectItem value="air">Air</SelectItem>
                      <SelectItem value="road">Road</SelectItem>
                      <SelectItem value="rail">Rail</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="trackingRef"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tracking reference</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Route & incoterms</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="originPort"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Origin port / airport / terminal</FormLabel>
                  <FormControl>
                    <Input placeholder="Shanghai" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="destPort"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Destination port / airport / terminal</FormLabel>
                  <FormControl>
                    <Input placeholder="Mombasa" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="etd"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>ETD</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="eta"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>ETA</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="incoterm"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Incoterm</FormLabel>
                  <Select value={field.value || "__none"} onValueChange={(v) => field.onChange(v === "__none" ? "" : (v ?? ""))}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="__none">Select incoterm</SelectItem>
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
              name="incotermLocation"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Incoterm location</FormLabel>
                  <FormControl>
                    <Input placeholder="Mombasa Port" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className="sm:col-span-2">
              <p className="mb-2 text-sm font-semibold text-ink">Origin (door-to-door)</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="originCountry"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Country</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="originCity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>City</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="originFacility"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Facility / warehouse</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="originAddress"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Address</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <p className="mb-2 text-sm font-semibold text-ink">Destination (door-to-door)</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="destCountry"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Country</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="destCity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>City</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="destFacility"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Facility / warehouse</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="destAddress"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Address</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Cargo / items</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                cargoFields.append({ productId: "", description: "", qty: 1, unit: "EA", hsCode: "", hsDescription: "", countryOfOrigin: "", dangerousGoods: false })
              }
            >
              <Plus className="size-4" /> Add cargo line
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {cargoFields.fields.map((field, index) => (
              <div key={field.id} className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-4">
                <FormField
                  control={form.control}
                  name={`cargoLines.${index}.productId`}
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
                            form.setValue(`cargoLines.${index}.description`, product.name)
                            if (product.hsCode) form.setValue(`cargoLines.${index}.hsCode`, product.hsCode)
                            if (product.countryOfOrigin) form.setValue(`cargoLines.${index}.countryOfOrigin`, product.countryOfOrigin)
                            if (product.weightKg) form.setValue(`cargoLines.${index}.netWeightKg`, Number(product.weightKg))
                            if (product.uom) form.setValue(`cargoLines.${index}.unit`, product.uom)
                          }
                        }}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Link to a product to auto-fill HS code, origin, weight" />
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
                  name={`cargoLines.${index}.description`}
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Input placeholder="Galvanized steel coil" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`cargoLines.${index}.qty`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Qty</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          name={field.name}
                          ref={field.ref}
                          onBlur={field.onBlur}
                          value={field.value ?? ""}
                          onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`cargoLines.${index}.unit`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Unit</FormLabel>
                      <FormControl>
                        <Input placeholder="EA" {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`cargoLines.${index}.grossWeightKg`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Gross weight (kg)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.001"
                          name={field.name}
                          ref={field.ref}
                          onBlur={field.onBlur}
                          value={field.value ?? ""}
                          onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`cargoLines.${index}.netWeightKg`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Net weight (kg)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.001"
                          name={field.name}
                          ref={field.ref}
                          onBlur={field.onBlur}
                          value={field.value ?? ""}
                          onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`cargoLines.${index}.hsDescription`}
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>HS tariff description</FormLabel>
                      <FormControl>
                        <Input placeholder="Official tariff wording for the HS code" {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`cargoLines.${index}.volumeCbm`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Volume (CBM)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.001"
                          name={field.name}
                          ref={field.ref}
                          onBlur={field.onBlur}
                          value={field.value ?? ""}
                          onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`cargoLines.${index}.hsCode`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>HS code</FormLabel>
                      <FormControl>
                        <HsCodeInput
                          value={field.value ?? ""}
                          onBlur={field.onBlur}
                          list={`hs-code-suggestions-${index}`}
                          onChange={(value) => {
                            field.onChange(value)
                            const match = hsCodesData?.hsCodes.find((h) => h.code === value)
                            if (match) {
                              form.setValue(`cargoLines.${index}.hsDescription`, match.description)
                              if (match.dutyRatePercent) form.setValue(`cargoLines.${index}.dutyRatePercent`, Number(match.dutyRatePercent))
                              if (match.vatRatePercent) form.setValue(`cargoLines.${index}.vatRatePercent`, Number(match.vatRatePercent))
                              if (match.exciseRatePercent) form.setValue(`cargoLines.${index}.exciseRatePercent`, Number(match.exciseRatePercent))
                            }
                          }}
                          onPick={(result: HsCodeLookupResult) => form.setValue(`cargoLines.${index}.hsDescription`, result.description)}
                        />
                      </FormControl>
                      <datalist id={`hs-code-suggestions-${index}`}>
                        {hsCodesData?.hsCodes.map((h) => (
                          <option key={h.id} value={h.code}>
                            {h.description}
                          </option>
                        ))}
                      </datalist>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`cargoLines.${index}.countryOfOrigin`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Country of origin</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`cargoLines.${index}.numberOfPackages`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>No. of packages</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          name={field.name}
                          ref={field.ref}
                          onBlur={field.onBlur}
                          value={field.value ?? ""}
                          onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <div className="flex items-end justify-between gap-2 sm:col-span-4">
                  <FormField
                    control={form.control}
                    name={`cargoLines.${index}.dangerousGoods`}
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center gap-2">
                        <FormControl>
                          <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                        <FormLabel className="!mt-0">Dangerous / hazardous goods</FormLabel>
                      </FormItem>
                    )}
                  />
                  {cargoFields.fields.length > 1 && (
                    <Button type="button" variant="ghost" size="icon-sm" onClick={() => cargoFields.remove(index)}>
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
            <CardTitle className="text-base">Containers</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => containerFields.append({ containerNo: "", sealNo: "", containerType: "", containerSize: "" })}
            >
              <Plus className="size-4" /> Add container
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {containerFields.fields.map((field, index) => (
              <div key={field.id} className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-5">
                <FormField
                  control={form.control}
                  name={`containers.${index}.containerNo`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Container no.</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`containers.${index}.sealNo`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Seal no.</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`containers.${index}.containerType`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Type</FormLabel>
                      <FormControl>
                        <Input placeholder="Dry, Reefer..." {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`containers.${index}.containerSize`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Size</FormLabel>
                      <FormControl>
                        <Input placeholder="40HC" {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`containers.${index}.grossWeightKg`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Gross weight (kg)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          name={field.name}
                          ref={field.ref}
                          onBlur={field.onBlur}
                          value={field.value ?? ""}
                          onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                {containerFields.fields.length > 1 && (
                  <Button type="button" variant="ghost" size="icon-sm" onClick={() => containerFields.remove(index)}>
                    <Trash2 className="size-4 text-danger" />
                  </Button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Customs & trade compliance</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="customsRegime"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Customs regime</FormLabel>
                  <Select value={field.value || "__none"} onValueChange={(v) => field.onChange(v === "__none" ? "" : (v ?? ""))}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="__none">Select regime</SelectItem>
                      {CUSTOMS_REGIMES.map((r) => (
                        <SelectItem key={r} value={r} className="capitalize">
                          {r.replaceAll("_", " ").toLowerCase()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="customsDeclarationNumber"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Customs declaration number</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="customsOffice"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Customs office / border post</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="customsProcedureCode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Customs procedure code</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="customsBroker"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Customs broker</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="masterBlNumber"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Master B/L number</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="houseBlNumber"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>House B/L number</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? "Saving..." : "Create shipment"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
