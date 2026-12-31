"use client"

import { useState } from "react"
import { useForm, useFieldArray } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Plus, Trash2 } from "lucide-react"

import {
  warehouseSchema,
  WAREHOUSE_TYPES,
  WAREHOUSE_STATUSES,
  STORAGE_CAPABILITIES,
  TRANSPORT_ACCESS_TYPES,
  WAREHOUSE_VEHICLE_ACCESS_TYPES,
  LOADING_EQUIPMENT_TYPES,
  SECURITY_FEATURES,
  REORDER_METHODS,
  type WarehouseInput,
} from "@/lib/validations/warehouse"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useCreateWarehouse, useUpdateWarehouse, type WarehouseDetail } from "@/hooks/use-warehouses"

interface WarehouseFormProps {
  warehouse?: WarehouseDetail
}

export const WAREHOUSE_TYPE_LABELS: Record<(typeof WAREHOUSE_TYPES)[number], string> = {
  DISTRIBUTION_CENTER: "Distribution Center",
  FULFILLMENT_CENTER: "Fulfillment Center",
  MANUFACTURING_WAREHOUSE: "Manufacturing Warehouse",
  RAW_MATERIALS_WAREHOUSE: "Raw Materials Warehouse",
  FINISHED_GOODS_WAREHOUSE: "Finished Goods Warehouse",
  COLD_STORAGE: "Cold Storage",
  BONDED_WAREHOUSE: "Bonded Warehouse",
  TRANSIT_WAREHOUSE: "Transit Warehouse",
  CROSS_DOCKING_FACILITY: "Cross-Docking Facility",
  THIRD_PARTY_LOGISTICS: "Third-Party Logistics (3PL) Warehouse",
  PORT_WAREHOUSE: "Port Warehouse",
  AIRPORT_CARGO_WAREHOUSE: "Airport Cargo Warehouse",
}

export const STORAGE_CAPABILITY_LABELS: Record<(typeof STORAGE_CAPABILITIES)[number], string> = {
  GENERAL_STORAGE: "General Storage",
  TEMPERATURE_CONTROLLED: "Temperature Controlled",
  COLD_STORAGE: "Cold Storage",
  FROZEN_STORAGE: "Frozen Storage",
  HAZARDOUS_MATERIALS: "Hazardous Materials",
  HIGH_VALUE_GOODS: "High-Value Goods",
  BULK_STORAGE: "Bulk Storage",
  CONTAINER_STORAGE: "Container Storage",
}

export const TRANSPORT_ACCESS_LABELS: Record<(typeof TRANSPORT_ACCESS_TYPES)[number], string> = {
  TRUCK_ACCESS: "Truck Access",
  CONTAINER_ACCESS: "Container Access",
  RAIL_ACCESS: "Rail Access",
  PORT_ACCESS: "Port Access",
  AIRPORT_ACCESS: "Airport Access",
}

export const VEHICLE_ACCESS_LABELS: Record<(typeof WAREHOUSE_VEHICLE_ACCESS_TYPES)[number], string> = {
  MOTORCYCLE: "Motorcycle",
  VAN: "Van",
  SMALL_TRUCK: "Small Truck",
  HEAVY_TRUCK: "Heavy Truck",
  CONTAINER_TRUCK: "Container Truck",
  LOWBED: "Lowbed",
  FLATBED: "Flatbed",
}

export const LOADING_EQUIPMENT_LABELS: Record<(typeof LOADING_EQUIPMENT_TYPES)[number], string> = {
  FORKLIFT: "Forklift",
  CRANE: "Crane",
  LOADING_DOCK: "Loading Dock",
  PALLET_JACK: "Pallet Jack",
  CONVEYOR: "Conveyor",
}

export const SECURITY_FEATURE_LABELS: Record<(typeof SECURITY_FEATURES)[number], string> = {
  CCTV: "CCTV",
  SECURITY_24_7: "24/7 Security",
  ACCESS_CONTROL: "Access Control",
  FIRE_PROTECTION: "Fire Protection",
  INSURANCE: "Insurance",
}

export const REORDER_METHOD_LABELS: Record<(typeof REORDER_METHODS)[number], string> = {
  MANUAL: "Manual",
  REORDER_POINT: "Reorder Point",
  DEMAND_FORECAST: "Demand Forecast",
  AI_RECOMMENDED: "AI Recommended",
}

function csvToArray(value: string): string[] {
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
}

/** A comma-separated free-text field bound to a string[] form value — for open-ended lists like certifications. */
function ArrayField({ label, placeholder, value, onChange }: { label: string; placeholder: string; value: string[]; onChange: (next: string[]) => void }) {
  const [text, setText] = useState(() => value.join(", "))
  return (
    <FormItem>
      <FormLabel>{label}</FormLabel>
      <FormControl>
        <Input placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} onBlur={() => onChange(csvToArray(text))} />
      </FormControl>
    </FormItem>
  )
}

/** A fixed checkbox grid bound to a string[] form value — for enumerated capability/equipment/access lists. */
function CheckboxGroup<T extends string>({
  label,
  options,
  labels,
  value,
  onChange,
}: {
  label: string
  options: readonly T[]
  labels: Record<T, string>
  value: T[]
  onChange: (next: T[]) => void
}) {
  function toggle(option: T) {
    onChange(value.includes(option) ? value.filter((v) => v !== option) : [...value, option])
  }

  return (
    <FormItem className="sm:col-span-2">
      <FormLabel>{label}</FormLabel>
      <div className="grid gap-2 sm:grid-cols-3">
        {options.map((option) => (
          <label key={option} className="flex items-center gap-2 text-sm text-ink">
            <Checkbox checked={value.includes(option)} onCheckedChange={() => toggle(option)} />
            {labels[option]}
          </label>
        ))}
      </div>
    </FormItem>
  )
}

export function WarehouseForm({ warehouse }: WarehouseFormProps) {
  const router = useRouter()
  const isEdit = !!warehouse

  const form = useForm<WarehouseInput>({
    resolver: zodResolver(warehouseSchema),
    defaultValues: {
      name: warehouse?.name ?? "",
      warehouseCode: warehouse?.warehouseCode ?? "",
      type: (warehouse?.type as WarehouseInput["type"]) ?? undefined,
      description: warehouse?.description ?? "",
      status: (warehouse?.status as WarehouseInput["status"]) ?? "ACTIVE",

      address: warehouse?.address ?? "",
      addressLine2: warehouse?.addressLine2 ?? "",
      country: warehouse?.country ?? "",
      stateProvince: warehouse?.stateProvince ?? "",
      city: warehouse?.city ?? "",
      postalCode: warehouse?.postalCode ?? "",
      latitude: warehouse?.latitude ?? undefined,
      longitude: warehouse?.longitude ?? undefined,
      timezone: warehouse?.timezone ?? "",

      totalCapacity: warehouse?.totalCapacity ?? undefined,
      capacityUnit: warehouse?.capacityUnit ?? "",
      floorAreaSqm: warehouse?.floorAreaSqm ?? undefined,
      maxWeightCapacityTonnes: warehouse?.maxWeightCapacityTonnes ?? undefined,
      loadingDocks: warehouse?.loadingDocks ?? undefined,
      storageLocations: warehouse?.storageLocations ?? undefined,
      storageCapabilities: (warehouse?.storageCapabilities as WarehouseInput["storageCapabilities"]) ?? [],

      is24x7: warehouse?.is24x7 ?? false,
      operatingHoursNote: warehouse?.operatingHoursNote ?? "",
      receivingHours: warehouse?.receivingHours ?? "",
      dispatchHours: warehouse?.dispatchHours ?? "",
      appointmentRequired: warehouse?.appointmentRequired ?? false,

      transportAccess: (warehouse?.transportAccess as WarehouseInput["transportAccess"]) ?? [],
      vehicleAccess: (warehouse?.vehicleAccess as WarehouseInput["vehicleAccess"]) ?? [],
      loadingEquipment: (warehouse?.loadingEquipment as WarehouseInput["loadingEquipment"]) ?? [],

      isBonded: warehouse?.isBonded ?? false,
      isCustomsControlled: warehouse?.isCustomsControlled ?? false,
      isFreeTradeZone: warehouse?.isFreeTradeZone ?? false,
      customsRegistrationNumber: warehouse?.customsRegistrationNumber ?? "",
      bondLicenseNumber: warehouse?.bondLicenseNumber ?? "",
      nearestPort: warehouse?.nearestPort ?? "",
      nearestAirport: warehouse?.nearestAirport ?? "",
      nearestBorderCrossing: warehouse?.nearestBorderCrossing ?? "",

      certifications: warehouse?.certifications ?? [],
      securityFeatures: (warehouse?.securityFeatures as WarehouseInput["securityFeatures"]) ?? [],

      allowNegativeInventory: warehouse?.allowNegativeInventory ?? false,
      enableBinLocations: warehouse?.enableBinLocations ?? true,
      enableBatchTracking: warehouse?.enableBatchTracking ?? false,
      enableSerialTracking: warehouse?.enableSerialTracking ?? false,
      enableExpiryTracking: warehouse?.enableExpiryTracking ?? false,
      enableCycleCounting: warehouse?.enableCycleCounting ?? true,
      defaultReorderMethod: (warehouse?.defaultReorderMethod as WarehouseInput["defaultReorderMethod"]) ?? "MANUAL",

      contacts: warehouse?.contacts.map((c) => ({
        name: c.name,
        title: c.title ?? "",
        email: c.email ?? "",
        phone: c.phone ?? "",
        isPrimary: c.isPrimary,
        isEmergency: c.isEmergency,
      })) ?? [{ name: "", title: "", email: "", phone: "", isPrimary: true, isEmergency: false }],
    },
  })

  const { fields, append, remove } = useFieldArray({ control: form.control, name: "contacts" })

  const createMutation = useCreateWarehouse()
  const updateMutation = useUpdateWarehouse(warehouse?.id ?? "")
  const isSubmitting = createMutation.isPending || updateMutation.isPending

  async function onSubmit(data: WarehouseInput) {
    try {
      if (isEdit) {
        await updateMutation.mutateAsync(data)
        toast.success("Warehouse updated")
        router.push(`/dashboard/warehouses/${warehouse.id}`)
      } else {
        const created = await createMutation.mutateAsync(data)
        toast.success("Warehouse created — a Receiving and Storage zone were set up automatically")
        router.push(`/dashboard/warehouses/${created.id}`)
      }
      router.refresh()
    } catch {
      toast.error("Something went wrong — please try again")
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">1. Basic information</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Warehouse name</FormLabel>
                  <FormControl>
                    <Input placeholder="Nairobi Distribution Center" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="warehouseCode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Warehouse code</FormLabel>
                  <FormControl>
                    <Input placeholder="Auto-generated if left blank, e.g. WH-KE-001" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Warehouse type</FormLabel>
                  <Select value={field.value || "__none"} onValueChange={(v) => field.onChange(v === "__none" ? "" : v)}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="__none">Select type</SelectItem>
                      {WAREHOUSE_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {WAREHOUSE_TYPE_LABELS[t]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Status</FormLabel>
                  <Select value={field.value} onValueChange={(v) => v && field.onChange(v)}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {WAREHOUSE_STATUSES.map((s) => (
                        <SelectItem key={s} value={s} className="capitalize">
                          {s.replaceAll("_", " ").toLowerCase()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea placeholder="Regional distribution facility" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">2. Location</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="country"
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
              name="stateProvince"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>State / Province</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="city"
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
              name="postalCode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Postal code</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>Address line 1</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="addressLine2"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>Address line 2 (optional)</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="latitude"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Latitude</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.0001"
                      value={field.value ?? ""}
                      onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="longitude"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Longitude</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.0001"
                      value={field.value ?? ""}
                      onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="timezone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Timezone</FormLabel>
                  <FormControl>
                    <Input placeholder="Africa/Kampala" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">3. Capacity & storage</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="flex gap-2 sm:col-span-2">
              <FormField
                control={form.control}
                name="totalCapacity"
                render={({ field }) => (
                  <FormItem className="flex-1">
                    <FormLabel>Total storage capacity</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.1"
                        value={field.value ?? ""}
                        onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="capacityUnit"
                render={({ field }) => (
                  <FormItem className="w-28">
                    <FormLabel>Unit</FormLabel>
                    <FormControl>
                      <Input placeholder="m³" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="floorAreaSqm"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Total floor area (m²)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.1"
                      value={field.value ?? ""}
                      onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="maxWeightCapacityTonnes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Maximum weight capacity (tonnes)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.1"
                      value={field.value ?? ""}
                      onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="loadingDocks"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Number of loading docks</FormLabel>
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
              name="storageLocations"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Number of storage locations</FormLabel>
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
              name="storageCapabilities"
              render={({ field }) => (
                <CheckboxGroup
                  label="Storage capabilities"
                  options={STORAGE_CAPABILITIES}
                  labels={STORAGE_CAPABILITY_LABELS}
                  value={field.value ?? []}
                  onChange={field.onChange}
                />
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">4. Operations & contacts</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="operatingHoursNote"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>Operating hours</FormLabel>
                  <FormControl>
                    <Input placeholder="Mon–Fri 08:00–18:00, Sat 08:00–13:00" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="receivingHours"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Receiving hours</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="dispatchHours"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Dispatch hours</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <div className="flex items-center gap-6 sm:col-span-2">
              <FormField
                control={form.control}
                name="is24x7"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <FormLabel className="!mt-0">24/7 operations</FormLabel>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="appointmentRequired"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <FormLabel className="!mt-0">Appointment required</FormLabel>
                  </FormItem>
                )}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Warehouse contacts</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => append({ name: "", title: "", email: "", phone: "", isPrimary: false, isEmergency: false })}
            >
              <Plus className="size-4" /> Add contact
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {fields.map((field, index) => (
              <div key={field.id} className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name={`contacts.${index}.name`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`contacts.${index}.title`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Title (e.g. Warehouse Manager)</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`contacts.${index}.email`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`contacts.${index}.phone`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <div className="flex items-center gap-4 sm:col-span-2">
                  <FormField
                    control={form.control}
                    name={`contacts.${index}.isPrimary`}
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center gap-2">
                        <FormControl>
                          <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                        <FormLabel className="!mt-0">Primary contact</FormLabel>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name={`contacts.${index}.isEmergency`}
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center gap-2">
                        <FormControl>
                          <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                        <FormLabel className="!mt-0">Emergency contact</FormLabel>
                      </FormItem>
                    )}
                  />
                  {fields.length > 1 && (
                    <Button type="button" variant="ghost" size="icon-sm" className="ml-auto" onClick={() => remove(index)}>
                      <Trash2 className="size-4 text-danger" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">5. Logistics & transport access</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="transportAccess"
              render={({ field }) => (
                <CheckboxGroup
                  label="Transport capabilities"
                  options={TRANSPORT_ACCESS_TYPES}
                  labels={TRANSPORT_ACCESS_LABELS}
                  value={field.value ?? []}
                  onChange={field.onChange}
                />
              )}
            />
            <FormField
              control={form.control}
              name="vehicleAccess"
              render={({ field }) => (
                <CheckboxGroup
                  label="Vehicle access"
                  options={WAREHOUSE_VEHICLE_ACCESS_TYPES}
                  labels={VEHICLE_ACCESS_LABELS}
                  value={field.value ?? []}
                  onChange={field.onChange}
                />
              )}
            />
            <FormField
              control={form.control}
              name="loadingEquipment"
              render={({ field }) => (
                <CheckboxGroup
                  label="Loading equipment"
                  options={LOADING_EQUIPMENT_TYPES}
                  labels={LOADING_EQUIPMENT_LABELS}
                  value={field.value ?? []}
                  onChange={field.onChange}
                />
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">6. International & compliance</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-wrap items-center gap-6 sm:col-span-2">
              <FormField
                control={form.control}
                name="isBonded"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <FormLabel className="!mt-0">Bonded warehouse</FormLabel>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="isCustomsControlled"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <FormLabel className="!mt-0">Customs controlled</FormLabel>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="isFreeTradeZone"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <FormLabel className="!mt-0">Free trade zone</FormLabel>
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="customsRegistrationNumber"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Customs registration number</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="bondLicenseNumber"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Bond / license number</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="nearestPort"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nearest port</FormLabel>
                  <FormControl>
                    <Input placeholder="Mombasa Port" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="nearestAirport"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nearest airport</FormLabel>
                  <FormControl>
                    <Input placeholder="Jomo Kenyatta International Airport" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="nearestBorderCrossing"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nearest border crossing</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="certifications"
              render={({ field }) => (
                <ArrayField label="Certifications" placeholder="ISO 9001, ISO 22000" value={field.value ?? []} onChange={field.onChange} />
              )}
            />
            <FormField
              control={form.control}
              name="securityFeatures"
              render={({ field }) => (
                <CheckboxGroup
                  label="Security features"
                  options={SECURITY_FEATURES}
                  labels={SECURITY_FEATURE_LABELS}
                  value={field.value ?? []}
                  onChange={field.onChange}
                />
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">7. Inventory configuration</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3">
              {(
                [
                  ["allowNegativeInventory", "Allow negative inventory"],
                  ["enableBinLocations", "Enable bin locations"],
                  ["enableBatchTracking", "Enable batch tracking"],
                  ["enableSerialTracking", "Enable serial number tracking"],
                  ["enableExpiryTracking", "Enable expiry tracking"],
                  ["enableCycleCounting", "Enable cycle counting"],
                ] as const
              ).map(([name, label]) => (
                <FormField
                  key={name}
                  control={form.control}
                  name={name}
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center gap-2">
                      <FormControl>
                        <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                      <FormLabel className="!mt-0">{label}</FormLabel>
                    </FormItem>
                  )}
                />
              ))}
            </div>
            <FormField
              control={form.control}
              name="defaultReorderMethod"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Default reorder method</FormLabel>
                  <Select value={field.value} onValueChange={(v) => v && field.onChange(v)}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {REORDER_METHODS.map((m) => (
                        <SelectItem key={m} value={m}>
                          {REORDER_METHOD_LABELS[m]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : isEdit ? "Save changes" : "Create warehouse"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
