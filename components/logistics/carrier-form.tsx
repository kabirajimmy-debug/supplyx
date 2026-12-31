"use client"

import { useState } from "react"
import { useForm, useFieldArray } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Plus, Trash2 } from "lucide-react"

import { carrierSchema, CARRIER_TYPES, type CarrierInput } from "@/lib/validations/logistics"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useCreateCarrier, useUpdateCarrier, type CarrierDetail } from "@/hooks/use-carriers"

interface CarrierFormProps {
  carrier?: CarrierDetail
}

const CARRIER_TYPE_LABELS: Record<(typeof CARRIER_TYPES)[number], string> = {
  ROAD: "Road Transporter",
  AIR: "Air Freight Carrier",
  OCEAN: "Ocean Freight Carrier",
  RAIL: "Rail Carrier",
  COURIER: "Courier / Express",
  FREIGHT_FORWARDER: "Freight Forwarder",
  THIRD_PARTY_LOGISTICS: "3PL / Logistics Provider",
  CUSTOMS_AGENT: "Customs Clearing Agent",
}

function csvToArray(value: string): string[] {
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
}

/** A comma-separated free-text field bound to a string[] form value. */
function ArrayField({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string
  placeholder: string
  value: string[]
  onChange: (next: string[]) => void
}) {
  const [text, setText] = useState(() => value.join(", "))
  return (
    <FormItem>
      <FormLabel>{label}</FormLabel>
      <FormControl>
        <Input
          placeholder={placeholder}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => onChange(csvToArray(text))}
        />
      </FormControl>
    </FormItem>
  )
}

export function CarrierForm({ carrier }: CarrierFormProps) {
  const router = useRouter()
  const isEdit = !!carrier

  const form = useForm<CarrierInput>({
    resolver: zodResolver(carrierSchema),
    defaultValues: {
      name: carrier?.name ?? "",
      tradingName: carrier?.tradingName ?? "",
      carrierType: (carrier?.carrierType as CarrierInput["carrierType"]) ?? "",
      scacCode: carrier?.scacCode ?? "",
      taxId: carrier?.taxId ?? "",
      status: (carrier?.status as CarrierInput["status"]) ?? "ACTIVE",
      contactName: carrier?.contactName ?? "",
      contactEmail: carrier?.contactEmail ?? "",
      contactPhone: carrier?.contactPhone ?? "",
      website: carrier?.website ?? "",
      emergencyPhone: carrier?.emergencyPhone ?? "",
      country: carrier?.country ?? "",
      city: carrier?.city ?? "",
      physicalAddress: carrier?.physicalAddress ?? "",
      postalAddress: carrier?.postalAddress ?? "",
      latitude: carrier?.latitude ?? undefined,
      longitude: carrier?.longitude ?? undefined,
      operatingRegions: carrier?.operatingRegions ?? [],
      transportModes: carrier?.transportModes ?? [],
      vehicleTypes: carrier?.vehicleTypes ?? [],
      numberOfVehicles: carrier?.numberOfVehicles ?? undefined,
      maxCapacityTonnes: carrier?.maxCapacityTonnes ? Number(carrier.maxCapacityTonnes) : undefined,
      cargoTypesAccepted: carrier?.cargoTypesAccepted ?? [],
      dangerousGoods: carrier?.dangerousGoods ?? false,
      refrigerated: carrier?.refrigerated ?? false,
      oversizedCargo: carrier?.oversizedCargo ?? false,
      crossBorder: carrier?.crossBorder ?? false,
      gpsTrackingCapability: carrier?.gpsTrackingCapability ?? false,
      defaultCurrency: carrier?.defaultCurrency ?? "",
      paymentTerms: carrier?.paymentTerms ?? "",
      creditTerms: carrier?.creditTerms ?? "",
      bankName: carrier?.bankName ?? "",
      bankAccountName: carrier?.bankAccountName ?? "",
      bankAccountNumber: carrier?.bankAccountNumber ?? "",
      contacts: carrier?.contacts.map((c) => ({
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

  const createMutation = useCreateCarrier()
  const updateMutation = useUpdateCarrier(carrier?.id ?? "")
  const isSubmitting = createMutation.isPending || updateMutation.isPending

  async function onSubmit(data: CarrierInput) {
    try {
      if (isEdit) {
        await updateMutation.mutateAsync(data)
        toast.success("Carrier updated")
        router.push(`/dashboard/logistics/carriers/${carrier.id}`)
      } else {
        const created = await createMutation.mutateAsync(data)
        toast.success("Carrier added")
        router.push(`/dashboard/logistics/carriers/${(created as { id: string }).id}`)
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
            <CardTitle className="text-base">Basic information</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Legal / registered company name</FormLabel>
                  <FormControl>
                    <Input placeholder="Mabaale Rite Logistics Ltd" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="tradingName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Trading name</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="carrierType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Carrier type</FormLabel>
                  <Select value={field.value || "__none"} onValueChange={(v) => field.onChange(v && v !== "__none" ? v : "")}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="__none">Select type</SelectItem>
                      {CARRIER_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {CARRIER_TYPE_LABELS[t]}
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
                      <SelectItem value="ACTIVE">Active</SelectItem>
                      <SelectItem value="INACTIVE">Inactive</SelectItem>
                      <SelectItem value="BLOCKED">Blocked</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="scacCode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>SCAC code (optional)</FormLabel>
                  <FormControl>
                    <Input placeholder="MAEU" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="taxId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tax ID / registration number</FormLabel>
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
            <CardTitle className="text-base">Contact information</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="contactName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Primary contact name</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="contactEmail"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Contact email</FormLabel>
                  <FormControl>
                    <Input type="email" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="contactPhone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Contact phone</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="emergencyPhone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>24-hour / emergency contact</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="website"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Website</FormLabel>
                  <FormControl>
                    <Input placeholder="https://example.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Additional contacts</CardTitle>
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
                      <FormLabel>Title (e.g. Dispatch Officer)</FormLabel>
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
            <CardTitle className="text-base">Address & location</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="country"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Country of registration</FormLabel>
                  <FormControl>
                    <Input placeholder="Uganda" {...field} />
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
              name="physicalAddress"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>Physical address</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="postalAddress"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>Postal address</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="latitude"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>GPS latitude</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="any"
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
              name="longitude"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>GPS longitude</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="any"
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
              name="operatingRegions"
              render={({ field }) => (
                <div className="sm:col-span-2">
                  <ArrayField
                    label="Main operating regions"
                    placeholder="Uganda, Kenya, Tanzania, Rwanda"
                    value={field.value}
                    onChange={field.onChange}
                  />
                </div>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Transport capabilities & fleet</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="transportModes"
              render={({ field }) => (
                <ArrayField label="Transport modes" placeholder="Road, Air, Ocean" value={field.value} onChange={field.onChange} />
              )}
            />
            <FormField
              control={form.control}
              name="vehicleTypes"
              render={({ field }) => (
                <ArrayField label="Vehicle types" placeholder="Flatbed, Trailer, Truck" value={field.value} onChange={field.onChange} />
              )}
            />
            <FormField
              control={form.control}
              name="numberOfVehicles"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Number of vehicles</FormLabel>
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
              name="maxCapacityTonnes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Maximum capacity (tonnes)</FormLabel>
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
            <FormField
              control={form.control}
              name="cargoTypesAccepted"
              render={({ field }) => (
                <div className="sm:col-span-2">
                  <ArrayField
                    label="Cargo types accepted"
                    placeholder="General, Perishable, Bulk, Hazardous"
                    value={field.value}
                    onChange={field.onChange}
                  />
                </div>
              )}
            />
            <div className="grid grid-cols-2 gap-3 sm:col-span-2 sm:grid-cols-5">
              <FormField
                control={form.control}
                name="dangerousGoods"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <FormLabel className="!mt-0">Dangerous goods</FormLabel>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="refrigerated"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <FormLabel className="!mt-0">Refrigerated</FormLabel>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="oversizedCargo"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <FormLabel className="!mt-0">Oversized cargo</FormLabel>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="crossBorder"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <FormLabel className="!mt-0">Cross-border</FormLabel>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="gpsTrackingCapability"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <FormLabel className="!mt-0">GPS tracking</FormLabel>
                  </FormItem>
                )}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Commercial & financial</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="defaultCurrency"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Default currency</FormLabel>
                  <FormControl>
                    <Input placeholder="USD" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="paymentTerms"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Payment terms</FormLabel>
                  <FormControl>
                    <Input placeholder="Net 30" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="creditTerms"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Credit terms</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="bankName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Bank name</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="bankAccountName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Account name</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="bankAccountNumber"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Account number</FormLabel>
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
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : isEdit ? "Save changes" : "Add carrier"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
