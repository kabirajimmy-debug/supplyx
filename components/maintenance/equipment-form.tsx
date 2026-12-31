"use client"

import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"

import { equipmentSchema, type EquipmentInput } from "@/lib/validations/maintenance"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useCreateEquipment, useUpdateEquipment, useWorkCenterOptions, type EquipmentDetail } from "@/hooks/use-maintenance"

function numberField(field: { value: number | undefined; onChange: (v: number | undefined) => void }) {
  return {
    value: field.value ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value)),
  }
}

function toDateInput(value: string | null) {
  return value ? value.slice(0, 10) : ""
}

export function EquipmentForm({ equipment, onDone }: { equipment?: EquipmentDetail; onDone?: () => void }) {
  const createMutation = useCreateEquipment()
  const updateMutation = useUpdateEquipment(equipment?.id ?? "")
  const { data: workCentersData } = useWorkCenterOptions()
  const isEdit = !!equipment

  const form = useForm<EquipmentInput>({
    resolver: zodResolver(equipmentSchema),
    mode: "onTouched",
    defaultValues: equipment
      ? {
          name: equipment.name,
          category: equipment.category ?? "",
          manufacturer: equipment.manufacturer ?? "",
          model: equipment.model ?? "",
          serialNumber: equipment.serialNumber ?? "",
          criticality: equipment.criticality as EquipmentInput["criticality"],
          workCenterId: equipment.workCenterId ?? "",
          location: equipment.location ?? "",
          purchaseDate: toDateInput(equipment.purchaseDate),
          installationDate: toDateInput(equipment.installationDate),
          warrantyExpiry: toDateInput(equipment.warrantyExpiry),
          purchaseCost: equipment.purchaseCost ? Number(equipment.purchaseCost) : undefined,
        }
      : {
          name: "",
          category: "",
          manufacturer: "",
          model: "",
          serialNumber: "",
          criticality: "MEDIUM",
          workCenterId: "",
          location: "",
          purchaseDate: "",
          installationDate: "",
          warrantyExpiry: "",
          purchaseCost: undefined,
        },
  })

  async function onSubmit(data: EquipmentInput) {
    try {
      if (isEdit) {
        await updateMutation.mutateAsync(data)
        toast.success("Equipment updated")
        onDone?.()
      } else {
        await createMutation.mutateAsync(data)
        toast.success("Equipment added")
        form.reset()
      }
    } catch {
      toast.error("Something went wrong")
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Name</FormLabel>
                <FormControl>
                  <Input placeholder="CNC Mill #2" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="category"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Category</FormLabel>
                <FormControl>
                  <Input placeholder="Machining" {...field} />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="criticality"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Criticality</FormLabel>
                <Select value={field.value} onValueChange={(v) => v && field.onChange(v)}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="LOW">Low</SelectItem>
                    <SelectItem value="MEDIUM">Medium</SelectItem>
                    <SelectItem value="HIGH">High</SelectItem>
                    <SelectItem value="CRITICAL">Critical</SelectItem>
                  </SelectContent>
                </Select>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="manufacturer"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Manufacturer</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="model"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Model</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="serialNumber"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Serial number</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="workCenterId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Work center</FormLabel>
                <Select value={field.value || "__none"} onValueChange={(v) => field.onChange(v && v !== "__none" ? v : "")}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="__none">None</SelectItem>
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
            name="location"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Location</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="purchaseDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Purchase date</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="installationDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Installation date</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="warrantyExpiry"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Warranty expiry</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="purchaseCost"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Purchase cost</FormLabel>
                <FormControl>
                  <Input type="number" step="0.01" {...numberField(field)} />
                </FormControl>
              </FormItem>
            )}
          />
        </div>
        <div className="flex gap-2">
          {isEdit && onDone && (
            <Button type="button" variant="outline" size="sm" onClick={onDone}>
              Cancel
            </Button>
          )}
          <Button type="submit" size="sm" disabled={createMutation.isPending || updateMutation.isPending}>
            {isEdit
              ? updateMutation.isPending
                ? "Saving..."
                : "Save changes"
              : createMutation.isPending
                ? "Saving..."
                : "Add equipment"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
