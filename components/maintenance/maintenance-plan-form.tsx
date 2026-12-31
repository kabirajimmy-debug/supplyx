"use client"

import { useForm, useFieldArray } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"
import { Plus, Trash2 } from "lucide-react"

import { maintenancePlanSchema, type MaintenancePlanInput } from "@/lib/validations/maintenance-plans"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useCreateMaintenancePlan } from "@/hooks/use-maintenance-plans"
import { useEquipmentOptions } from "@/hooks/use-maintenance"

function numberField(field: { value: number | undefined; onChange: (v: number | undefined) => void }) {
  return {
    value: field.value ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value)),
  }
}

export function MaintenancePlanForm({ onDone }: { onDone: () => void }) {
  const createMutation = useCreateMaintenancePlan()
  const { data: equipmentData } = useEquipmentOptions()

  const form = useForm<MaintenancePlanInput>({
    resolver: zodResolver(maintenancePlanSchema),
    mode: "onTouched",
    defaultValues: {
      name: "",
      equipmentId: "",
      taskDescription: "",
      checklistTemplate: [],
      frequencyType: "TIME",
      frequencyDays: 30,
      priority: "MEDIUM",
      technicianId: "",
      active: true,
    },
  })

  const frequencyType = form.watch("frequencyType")
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "checklistTemplate" })

  async function onSubmit(data: MaintenancePlanInput) {
    try {
      await createMutation.mutateAsync(data)
      toast.success("Maintenance plan created")
      onDone()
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
                <FormLabel>Plan name</FormLabel>
                <FormControl>
                  <Input placeholder="Monthly lubrication" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="equipmentId"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Equipment</FormLabel>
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
                    {equipmentData?.equipment.map((e) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.assetNumber ? `${e.assetNumber} — ${e.name}` : e.name}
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
            name="frequencyType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Frequency type</FormLabel>
                <Select value={field.value} onValueChange={(v) => v && field.onChange(v)}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="TIME">Time-based</SelectItem>
                    <SelectItem value="USAGE">Usage-based</SelectItem>
                  </SelectContent>
                </Select>
              </FormItem>
            )}
          />
          {frequencyType === "TIME" ? (
            <FormField
              control={form.control}
              name="frequencyDays"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Every N days</FormLabel>
                  <FormControl>
                    <Input type="number" {...numberField(field)} />
                  </FormControl>
                </FormItem>
              )}
            />
          ) : (
            <>
              <FormField
                control={form.control}
                name="frequencyUsage"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Every N units</FormLabel>
                    <FormControl>
                      <Input type="number" {...numberField(field)} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="usageUnit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Unit</FormLabel>
                    <FormControl>
                      <Input placeholder="hours" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </>
          )}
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
            name="estimatedHours"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Estimated hours</FormLabel>
                <FormControl>
                  <Input type="number" step="0.5" {...numberField(field)} />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="taskDescription"
            render={({ field }) => (
              <FormItem className="sm:col-span-4">
                <FormLabel>Task description</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
              </FormItem>
            )}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-ink">Checklist template</p>
            <Button type="button" variant="outline" size="sm" onClick={() => append({ description: "" })}>
              <Plus className="size-4" /> Add item
            </Button>
          </div>
          {fields.map((field, index) => (
            <div key={field.id} className="flex items-center gap-2">
              <Input {...form.register(`checklistTemplate.${index}.description`)} placeholder="Check item" />
              <Button type="button" variant="ghost" size="icon-sm" onClick={() => remove(index)}>
                <Trash2 className="size-4 text-danger" />
              </Button>
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={createMutation.isPending}>
            {createMutation.isPending ? "Saving..." : "Create plan"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
